// Plans today's meals with AI (OpenAI's GPT-6 Luna): 2 breakfast options, 1 lunch, 1 dinner, that over the day
// use up every leftover (as part of good meals, not on their own), with a recipe for each dish.
// For families that have AI turned on; one plan counts as one AI use.
// Sign-in, the family check, the daily limit and errors are handled in ../_shared/serve.ts.

import { quickly, serveAI } from '../_shared/serve.ts'
import { cleanPlan, MODEL, PLAN_SCHEMA, planPrompt, readPlanRequest, SYSTEM_PROMPT } from './plan.ts'

serveAI({
  read: readPlanRequest,
  async run(openai, request) {
    const completion = await quickly((quick) =>
      openai.chat.completions.create({
        model: MODEL,
        max_completion_tokens: 10000,
        ...(quick ? { reasoning_effort: 'low' as const } : {}),
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'meal_plan', strict: true, schema: PLAN_SCHEMA as unknown as Record<string, unknown> },
        },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: planPrompt(request) },
        ],
      }),
    )
    const choice = completion.choices[0]
    console.log(`plan: ${MODEL}, ${completion.usage?.prompt_tokens} tokens in, ${completion.usage?.completion_tokens} out`)
    if (choice?.message.refusal) return { error: 'refused', message: "Couldn't plan that. Try again." }
    if (!choice?.message.content || choice.finish_reason === 'length') {
      return { error: 'no_answer', message: "Couldn't make a plan. Try again." }
    }
    const dishes = cleanPlan(choice.message.content, request)
    if (dishes.length === 0) return { error: 'no_answer', message: "Couldn't make a plan. Try again." }
    return { dishes }
  },
})
