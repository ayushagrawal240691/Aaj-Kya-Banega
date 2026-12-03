// The parts of planning meals with AI that don't need the internet: checking what the app sent,
// the instructions for the AI, and tidying its answer. Tested in plan.test.ts.

import { text } from '../_shared/web.ts'

/** Planning from a typed list is easy, so the small, cheap model is enough. */
export const MODEL = 'gpt-6-luna'

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type Meal = (typeof MEALS)[number]

export interface PlanRequest {
  leftovers: { item: string; quantity: string }[]
  /** One line per family member: their food rules and health notes (no names). */
  people: string[]
  /** Rules for everyone, e.g. "nothing spicy". */
  everyone: string
  /** The meals to plan: all three, or one for "More options". */
  meals: Meal[]
  /** Dishes already planned for the other meals (when planning one meal). */
  planned: { meal: Meal; name: string; uses: string[] }[]
  /** Dish names not to suggest again (seen and swapped out). */
  avoid: string[]
}

const isMeal = (m: unknown): m is Meal => MEALS.includes(m as Meal)
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : [])

/** Checks what the app sent. Returns the request, or a message saying what's wrong. */
export function readPlanRequest(body: unknown): PlanRequest | string {
  if (typeof body !== 'object' || body === null) return 'Expected a JSON body'
  const b = body as Record<string, unknown>
  const leftovers = list(b.leftovers, 20)
    .map((l) => ({ item: text(l?.item, 40).toLowerCase(), quantity: text(l?.quantity, 30) }))
    .filter((l) => l.item)
  const people = list(b.people, 12).map((p) => text(p, 1200)).filter(Boolean)
  const meals = [...new Set(list(b.meals, 3).filter(isMeal))]
  if (people.length === 0) return 'No family members were sent'
  if (meals.length === 0) return 'No meals to plan'
  return {
    leftovers,
    people,
    everyone: text(b.everyone, 400),
    meals,
    planned: list(b.planned, 6)
      .filter((p) => isMeal(p?.meal))
      .map((p) => ({ meal: p.meal, name: text(p.name, 80), uses: list(p.uses, 20).map((u) => text(u, 40)) })),
    avoid: list(b.avoid, 40).map((a) => text(a, 80)).filter(Boolean),
  }
}

export const SYSTEM_PROMPT = `You plan home-cooked Indian meals for one family for today, using up their leftovers.

Rules, in order of importance:
1. Every dish must be safe and suitable for EVERY family member. Never break a "never" or "at most"
   rule. Read the health notes and respect them (for example, a sensitive gut means light, low-oil,
   non-fermented food). Food for a toddler must be soft. If a dish needs a small change for one
   person, say so in family_tip.
2. Use up the leftovers. Between the dishes you plan, every leftover listed must be used by at least
   one dish. Name them in uses_leftovers exactly as written in the list.
3. Simple, everyday Indian home cooking: common ingredients, 15–45 minutes, mild. A dish should feel
   like a real meal for its time of day.

For each dish give a short recipe for the whole family: ingredients with amounts, and 4–7 clear steps.
In "why", say in one sentence why it suits this family today. Keep everything short and plain.`

/** The shape the AI must answer in (structured output). */
export const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    dishes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          meal: { type: 'string', enum: [...MEALS] },
          name: { type: 'string' },
          minutes: { type: 'integer' },
          serves: { type: 'integer' },
          uses_leftovers: { type: 'array', items: { type: 'string' } },
          why: { type: 'string' },
          family_tip: { type: 'string' },
          ingredients: { type: 'array', items: { type: 'string' } },
          steps: { type: 'array', items: { type: 'string' } },
        },
        required: ['meal', 'name', 'minutes', 'serves', 'uses_leftovers', 'why', 'family_tip', 'ingredients', 'steps'],
        additionalProperties: false,
      },
    },
  },
  required: ['dishes'],
  additionalProperties: false,
} as const

/** The message to the AI: the family, the leftovers, and what to plan. */
export function planPrompt(r: PlanRequest): string {
  const lines = [
    `Family (${r.people.length} people):`,
    ...r.people.map((p, i) => `- Person ${i + 1}: ${p}`),
  ]
  if (r.everyone) lines.push(`For everyone: ${r.everyone}`)
  lines.push(
    '',
    r.leftovers.length > 0
      ? `Leftovers to use up today: ${r.leftovers.map((l) => (l.quantity ? `${l.item} (${l.quantity})` : l.item)).join(', ')}`
      : 'There are no leftovers today.',
  )
  if (r.planned.length > 0) {
    lines.push('Already planned for today:', ...r.planned.map((p) => `- ${p.meal}: ${p.name} (uses: ${p.uses.join(', ') || 'no leftovers'})`))
    const used = new Set(r.planned.flatMap((p) => p.uses))
    const left = r.leftovers.map((l) => l.item).filter((item) => !used.has(item))
    if (left.length > 0) lines.push(`Leftovers the other meals don't use, so this plan must: ${left.join(', ')}`)
  }
  if (r.avoid.length > 0) lines.push(`Don't suggest these again: ${r.avoid.join(', ')}`)
  lines.push(
    '',
    r.meals.length === 1
      ? `Plan exactly one ${r.meals[0]} dish.`
      : `Plan exactly one dish for each of: ${r.meals.join(', ')}.`,
  )
  return lines.join('\n')
}

export interface PlannedDish {
  meal: Meal
  name: string
  minutes: number
  serves: number
  usesLeftovers: string[]
  why: string
  familyTip: string
  ingredients: string[]
  steps: string[]
}

/** Tidies the AI's answer: one dish per asked-for meal, leftover names matched to the list, sizes capped. */
export function cleanPlan(answer: string, request: PlanRequest): PlannedDish[] {
  const raw = JSON.parse(answer) as { dishes?: unknown }
  const known = new Set(request.leftovers.map((l) => l.item))
  const dishes: PlannedDish[] = []
  for (const d of list(raw.dishes, 10)) {
    if (!request.meals.includes(d?.meal) || dishes.some((x) => x.meal === d.meal)) continue
    const name = text(d.name, 80)
    if (!name) continue
    dishes.push({
      meal: d.meal,
      name,
      minutes: Number.isInteger(d.minutes) && d.minutes > 0 ? Math.min(d.minutes, 240) : 30,
      serves: Number.isInteger(d.serves) && d.serves > 0 ? Math.min(d.serves, 20) : request.people.length,
      usesLeftovers: [...new Set(list(d.uses_leftovers, 20).map((u) => text(u, 40).toLowerCase()))].filter((u) =>
        known.has(u),
      ),
      why: text(d.why, 300),
      familyTip: text(d.family_tip, 300),
      ingredients: list(d.ingredients, 25).map((i) => text(i, 120)).filter(Boolean),
      steps: list(d.steps, 12).map((s) => text(s, 400)).filter(Boolean),
    })
  }
  return MEALS.flatMap((meal) => dishes.filter((d) => d.meal === meal))
}
