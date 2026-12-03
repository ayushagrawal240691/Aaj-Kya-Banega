// Reads leftovers from a photo with AI (OpenAI's GPT-6.2 Sol), for families that have it turned on.
//
// The app sends a (shrunk) photo. This code, running on Supabase's servers:
// 1. checks who is asking (their sign-in),
// 2. checks their family is in ai_households (supabase/003_ai_photos.sql),
// 3. counts the photo against the family's daily limit,
// 4. asks the AI what leftovers it sees, and sends the list back.
//
// The OpenAI API key is a Supabase secret (OPENAI_API_KEY). It never reaches the app.
// Setup: docs/AI_PHOTOS_SETUP.md

import OpenAI from 'npm:openai@7.58.0'
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { ANSWER_SCHEMA, cleanAnswer, corsHeaders, dailyLimit, MODEL, readRequest, SYSTEM_PROMPT, userPrompt } from './photo.ts'
import type { PhotoRequest } from './photo.ts'

const limit = dailyLimit(Deno.env.get('AI_DAILY_LIMIT'))
const apiKey = Deno.env.get('OPENAI_API_KEY')?.trim()
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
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
  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '')
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } }
  if (!auth.user) return reply(401, { error: 'signed_out', message: 'Please sign in first' })

  // 2. Is AI on for their family?
  const { data: families } = await admin.from('household_members').select('household_id').eq('user_id', auth.user.id)
  const { data: membership } = await admin
    .from('ai_households')
    .select('household_id')
    .in('household_id', (families ?? []).map((f) => f.household_id))
    .limit(1)
    .maybeSingle()
  if (!membership) {
    return reply(403, { error: 'not_enabled', message: "Photo reading isn't turned on for your family" })
  }
  if (!openai) return reply(503, { error: 'no_key', message: "Photo reading isn't set up yet (no API key)" })

  const request = readRequest(await req.json().catch(() => null))
  if (typeof request === 'string') return reply(400, { error: 'bad_photo', message: request })

  // 3. Count it against today's limit.
  const { data: allowed, error: countError } = await admin.rpc('use_ai_photo', {
    h: membership.household_id,
    daily_limit: limit,
  })
  if (countError) return reply(500, { error: 'server', message: 'Could not check the daily limit' })
  if (!allowed) {
    return reply(429, { error: 'limit', message: `That's all ${limit} photos for today. Try again tomorrow!` })
  }

  // 4. Ask the AI.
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
