// What every AI function does around the AI call itself:
// 1. checks who is asking (their sign-in),
// 2. asks the database, as that person, whether AI is on for their family and a use is left today,
//    and counts this one (claim_ai_photo in supabase/004_ai_photo_check.sql),
// 3. runs the function's own work, and turns AI errors into messages people understand.
//
// The OpenAI API key is a Supabase secret (OPENAI_API_KEY). It never reaches the app.

import OpenAI from 'npm:openai@7.58.0'
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { corsHeaders, dailyLimit } from './web.ts'

const limit = dailyLimit(Deno.env.get('AI_DAILY_LIMIT'))
const apiKey = Deno.env.get('OPENAI_API_KEY')?.trim()
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const publicKey = Deno.env.get('SUPABASE_ANON_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default

// No retries and at most 70 seconds, so the app (which waits 90) always gets an answer or an error.
const openai = apiKey ? new OpenAI({ apiKey, maxRetries: 0, timeout: 70_000 }) : null

/** A database connection acting as the person asking, so the database's own rules apply. */
const asUser = (authorization: string) =>
  createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  })

export interface AIFunction<Request> {
  /** Checks what the app sent: the request, or a message saying what's wrong. */
  read: (body: unknown) => Request | string
  /** Asks the AI. Returns the answer for the app, or an error code and message. */
  run: (openai: OpenAI, request: Request) => Promise<Record<string, unknown>>
}

/**
 * Asks the AI to think less before answering (faster and cheaper). If the model doesn't take
 * that setting, asks again without it.
 */
export async function quickly<T>(ask: (quick: boolean) => Promise<T>): Promise<T> {
  try {
    return await ask(true)
  } catch (e) {
    if (!(e instanceof OpenAI.BadRequestError && `${e.param} ${e.message}`.includes('reasoning_effort'))) throw e
    console.log('reasoning_effort not supported; asking again without it')
    return await ask(false)
  }
}

export function serveAI<Request>({ read, run }: AIFunction<Request>) {
  Deno.serve(async (req) => {
    const cors = corsHeaders(req.headers.get('Origin'))
    // `error` is a short code the app understands; `message` is for people.
    const reply = (status: number, body: Record<string, unknown>) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    if (req.method !== 'POST') return reply(405, { error: 'method', message: 'Use POST' })

    // 1. Who is asking?
    const authorization = req.headers.get('Authorization') ?? ''
    const db = asUser(authorization)
    const token = authorization.replace(/^Bearer /, '')
    const { data: auth, error: authError } = token ? await db.auth.getUser(token) : { data: { user: null }, error: null }
    if (authError) console.error('Sign-in check failed:', authError.message)
    if (!auth.user) return reply(401, { error: 'signed_out', message: 'Please sign in first' })

    if (!openai) return reply(503, { error: 'no_key', message: "AI isn't set up yet (no API key)" })
    const request = read(await req.json().catch(() => null))
    if (typeof request === 'string') return reply(400, { error: 'bad_request', message: request })

    // 2. Is AI on for their family, and is a use left today? (This also counts this one.)
    const { data: claim, error: claimError } = await db.rpc('claim_ai_photo', { daily_limit: limit })
    if (claimError) {
      console.error('claim_ai_photo failed:', claimError.message)
      return reply(500, { error: 'server', message: 'Could not check AI for your family. Try again.' })
    }
    if (claim === 'not_enabled') {
      return reply(403, { error: 'not_enabled', message: "AI isn't turned on for your family" })
    }
    if (claim === 'limit') {
      return reply(429, { error: 'limit', message: `That's all ${limit} AI uses for today. Try again tomorrow!` })
    }

    // 3. The function's own work.
    const started = Date.now()
    const seconds = () => ((Date.now() - started) / 1000).toFixed(1)
    try {
      const answer = await run(openai, request)
      console.log(`done in ${seconds()}s`)
      return reply(typeof answer.error === 'string' ? 422 : 200, answer)
    } catch (e) {
      if (e instanceof OpenAI.AuthenticationError || e instanceof OpenAI.PermissionDeniedError) {
        console.error('API key problem:', e.message)
        return reply(503, { error: 'no_key', message: 'The AI key is not working. Check it in Supabase.' })
      }
      if (e instanceof OpenAI.RateLimitError) {
        console.error('Rate limited or out of credit:', e.message)
        return reply(503, { error: 'busy', message: 'The AI is busy (or out of credit). Try again in a minute.' })
      }
      if (e instanceof OpenAI.APIConnectionTimeoutError) {
        console.error(`OpenAI took too long (${seconds()}s)`)
        return reply(504, { error: 'slow', message: 'The AI took too long. Try again in a minute.' })
      }
      if (e instanceof OpenAI.APIError) {
        console.error(`OpenAI error ${e.status}:`, e.message)
        return reply(502, { error: 'ai_error', message: 'The AI had a problem. Try again.' })
      }
      console.error(e)
      return reply(500, { error: 'server', message: 'Something went wrong. Try again.' })
    }
  })
}
