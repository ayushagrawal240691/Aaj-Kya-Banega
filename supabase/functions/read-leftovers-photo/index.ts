// Reads leftovers from a photo with AI (OpenAI's GPT-6.2 Sol), for families that have it turned on.
//
// The app sends a (shrunk) photo. This code, running on Supabase's servers:
// 1. checks who is asking (their sign-in),
// 2. asks the database, as that person, whether photo reading is on for their family and a photo
//    is left today, and counts this one (claim_ai_photo in supabase/004_ai_photo_check.sql),
// 3. asks the AI what leftovers it sees, and sends the list back.
//
// The OpenAI API key is a Supabase secret (OPENAI_API_KEY). It never reaches the app.
// Setup: docs/AI_PHOTOS_SETUP.md

import OpenAI from 'npm:openai@7.58.0'
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { ANSWER_SCHEMA, cleanAnswer, corsHeaders, dailyLimit, MODEL, readRequest, SYSTEM_PROMPT, userPrompt } from './photo.ts'
import type { PhotoRequest } from './photo.ts'

const limit = dailyLimit(Deno.env.get('AI_DAILY_LIMIT'))
const apiKey = Deno.env.get('OPENAI_API_KEY')?.trim()
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const publicKey = Deno.env.get('SUPABASE_ANON_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default

/** A database connection acting as the person who sent the photo, so the database's own rules apply. */
const asUser = (authorization: string) =>
  createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  })
// No retries and at most 70 seconds, so the app (which waits 90) always gets an answer or an error.
const openai = apiKey ? new OpenAI({ apiKey, maxRetries: 0, timeout: 70_000 }) : null

/**
 * Asks the AI what's in the photo. Its answer must match ANSWER_SCHEMA (strict JSON).
 * `quick` asks it to think less before answering: naming food doesn't need long thought, and
 * thinking is what makes it slow.
 */
async function askAI(client: OpenAI, request: PhotoRequest, quick: boolean) {
  const completion = await client.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 4000,
    ...(quick ? { reasoning_effort: 'low' as const } : {}),
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'leftovers', strict: true, schema: ANSWER_SCHEMA as unknown as Record<string, unknown> },
    },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:${request.mediaType};base64,${request.image}` } },
          { type: 'text', text: userPrompt(request.knownItems) },
        ],
      },
    ],
  })
  const choice = completion.choices[0]
  return {
    text: choice?.message.content ?? null,
    refused: Boolean(choice?.message.refusal),
    cutOff: choice?.finish_reason === 'length',
    tokensIn: completion.usage?.prompt_tokens ?? 0,
    tokensOut: completion.usage?.completion_tokens ?? 0,
  }
}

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

  if (!openai) return reply(503, { error: 'no_key', message: "Photo reading isn't set up yet (no API key)" })
  const request = readRequest(await req.json().catch(() => null))
  if (typeof request === 'string') return reply(400, { error: 'bad_photo', message: request })

  // 2. Is it on for their family, and is there a photo left today? (This also counts the photo.)
  const { data: claim, error: claimError } = await db.rpc('claim_ai_photo', { daily_limit: limit })
  if (claimError) {
    console.error('claim_ai_photo failed:', claimError.message)
    return reply(500, { error: 'server', message: 'Could not check photo reading for your family. Try again.' })
  }
  if (claim === 'not_enabled') {
    return reply(403, { error: 'not_enabled', message: "Photo reading isn't turned on for your family" })
  }
  if (claim === 'limit') {
    return reply(429, { error: 'limit', message: `That's all ${limit} photos for today. Try again tomorrow!` })
  }

  // 3. Ask the AI.
  const started = Date.now()
  try {
    let answer
    try {
      answer = await askAI(openai, request, true)
    } catch (e) {
      // If this model doesn't take the "think less" setting, ask again without it.
      if (!(e instanceof OpenAI.BadRequestError && `${e.param} ${e.message}`.includes('reasoning_effort'))) throw e
      console.log('reasoning_effort not supported; asking again without it')
      answer = await askAI(openai, request, false)
    }
    if (answer.refused) {
      return reply(422, { error: 'refused', message: "Couldn't read that photo. Try another one." })
    }
    if (!answer.text || answer.cutOff) {
      return reply(502, { error: 'no_answer', message: "Couldn't read that photo. Try again." })
    }
    const took = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`photo read: ${MODEL}, ${took}s, ${answer.tokensIn} tokens in, ${answer.tokensOut} out`)
    return reply(200, { ...cleanAnswer(answer.text) })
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
      console.error(`OpenAI took more than 70s (${((Date.now() - started) / 1000).toFixed(1)}s)`)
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
