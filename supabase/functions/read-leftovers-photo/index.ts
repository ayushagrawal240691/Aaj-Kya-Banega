// Reads leftovers from a photo with AI (OpenAI's GPT-6.2 Sol), for families that have AI turned on.
// Sign-in, the family check, the daily limit and errors are handled in ../_shared/serve.ts.
// Setup: docs/AI_PHOTOS_SETUP.md

import { quickly, serveAI } from '../_shared/serve.ts'
import { ANSWER_SCHEMA, cleanAnswer, MODEL, readRequest, SYSTEM_PROMPT, userPrompt } from './photo.ts'

serveAI({
  read: readRequest,
  async run(openai, request) {
    const completion = await quickly((quick) =>
      openai.chat.completions.create({
        model: MODEL,
        max_completion_tokens: 4000,
        // Naming food doesn't need long thought, and thinking is what makes it slow.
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
      }),
    )
    const choice = completion.choices[0]
    console.log(`photo: ${MODEL}, ${completion.usage?.prompt_tokens} tokens in, ${completion.usage?.completion_tokens} out`)
    if (choice?.message.refusal) return { error: 'refused', message: "Couldn't read that photo. Try another one." }
    if (!choice?.message.content || choice.finish_reason === 'length') {
      return { error: 'no_answer', message: "Couldn't read that photo. Try again." }
    }
    return { ...cleanAnswer(choice.message.content) }
  },
})
