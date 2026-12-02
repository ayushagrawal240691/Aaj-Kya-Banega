// Reads leftovers from a photo with AI (OpenAI or Claude), for families that have it turned on.
//
// The app sends a (shrunk) photo. This code, running on Supabase's servers:
// 1. checks who is asking (their sign-in),
// 2. checks their family is in ai_households (supabase/003_ai_photos.sql),
// 3. counts the photo against the family's daily limit,
// 4. asks the AI what leftovers it sees, and sends the list back.
//
// The API key is a Supabase secret (OPENAI_API_KEY, or ANTHROPIC_API_KEY for Claude).
// It never reaches the app.
// Setup: docs/AI_PHOTOS_SETUP.md

import Anthropic from 'npm:@anthropic-ai/sdk@1.9.0'
import OpenAI from 'npm:openai@7.58.0'
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import {
  ANSWER_SCHEMA, cleanAnswer, corsHeaders, dailyLimit, pickModel, pickProvider, readRequest, SYSTEM_PROMPT,
  userPrompt,
} from './photo.ts'
import type { PhotoRequest } from './photo.ts'

const keys = { openai: Deno.env.get('OPENAI_API_KEY'), anthropic: Deno.env.get('ANTHROPIC_API_KEY') }
const provider = pickProvider(keys)
const model = provider ? pickModel(provider, Deno.env.get('AI_MODEL')) : ''
const limit = dailyLimit(Deno.env.get('AI_DAILY_LIMIT'))
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})
const options = { maxRetries: 1, timeout: 60_000 }
const openai = provider === 'openai' ? new OpenAI({ apiKey: keys.openai, ...options }) : null
const anthropic = provider === 'anthropic' ? new Anthropic({ apiKey: keys.anthropic, ...options }) : null

/** What came back from the AI, whichever one it was. */
interface Reply {
  text: string | null
  refused: boolean
  cutOff: boolean
  tokensIn: number
  tokensOut: number
}

async function askOpenAI(client: OpenAI, request: PhotoRequest): Promise<Reply> {
  const completion = await client.chat.completions.create({
    model,
    max_completion_tokens: 4000,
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

async function askClaude(client: Anthropic, request: PhotoRequest): Promise<Reply> {
  const response = await client.messages.create({
    model,
    max_tokens: 4000,
    // A quick look is enough to name the food; low effort keeps it fast and cheap.
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: request.mediaType, data: request.image } },
          { type: 'text', text: userPrompt(request.knownItems) },
        ],
      },
    ],
  })
  return {
    text: response.content.find((b) => b.type === 'text')?.text ?? null,
    refused: response.stop_reason === 'refusal',
    cutOff: response.stop_reason === 'max_tokens',
    tokensIn: response.usage.input_tokens,
    tokensOut: response.usage.output_tokens,
  }
}

/** True if the AI said the key is wrong, or not allowed. */
const isKeyProblem = (e: unknown) =>
  e instanceof OpenAI.AuthenticationError ||
  e instanceof OpenAI.PermissionDeniedError ||
  e instanceof Anthropic.AuthenticationError ||
  e instanceof Anthropic.PermissionDeniedError
const isBusy = (e: unknown) => e instanceof OpenAI.RateLimitError || e instanceof Anthropic.RateLimitError
const isAIError = (e: unknown) => e instanceof OpenAI.APIError || e instanceof Anthropic.APIError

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
  if (!openai && !anthropic) {
    return reply(503, { error: 'no_key', message: "Photo reading isn't set up yet (no API key)" })
  }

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
  try {
    const answer = openai ? await askOpenAI(openai, request) : await askClaude(anthropic!, request)
    if (answer.refused) {
      return reply(422, { error: 'refused', message: "Couldn't read that photo. Try another one." })
    }
    if (!answer.text || answer.cutOff) {
      return reply(502, { error: 'no_answer', message: "Couldn't read that photo. Try again." })
    }
    console.log(`photo read: ${model}, ${answer.tokensIn} tokens in, ${answer.tokensOut} out`)
    return reply(200, { ...cleanAnswer(answer.text), model })
  } catch (e) {
    if (isKeyProblem(e)) {
      console.error('API key problem:', (e as Error).message)
      return reply(503, { error: 'no_key', message: 'The AI key is not working. Check it in Supabase.' })
    }
    if (isBusy(e)) {
      console.error('Rate limited or out of credit:', (e as Error).message)
      return reply(503, { error: 'busy', message: 'The AI is busy (or out of credit). Try again in a minute.' })
    }
    if (isAIError(e)) {
      console.error('AI error:', (e as Error).message)
      return reply(502, { error: 'ai_error', message: 'The AI had a problem. Try again.' })
    }
    console.error(e)
    return reply(500, { error: 'server', message: 'Something went wrong. Try again.' })
  }
})
