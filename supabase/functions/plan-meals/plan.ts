// The parts of planning meals with AI that don't need the internet: checking what the app sent,
// the instructions for the AI, and tidying its answer. Tested in plan.test.ts.

import { text } from '../_shared/web.ts'

/** Planning from a typed list is easy, so the small, cheap model is enough. */
export const MODEL = 'gpt-6-luna'

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type Meal = (typeof MEALS)[number]

/** How many dishes to suggest per meal. Breakfast options are alternatives: the family picks one. */
export const OPTIONS: Record<Meal, number> = { breakfast: 2, lunch: 1, dinner: 1 }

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

export const SYSTEM_PROMPT = `You plan good home-cooked Indian meals for one family for today. Over the
whole day, the meals should also use up the family's leftovers.

Think like an experienced home cook:
- Each dish is a proper, appealing meal that someone would happily choose, NOT just the leftovers
  reheated or put together. Never suggest a meal made only of leftovers (for example "leftover dal
  with leftover rice"), and never just rename a leftover as the dish.
- A leftover is one part of a meal, or an ingredient. A meal may use one leftover, a few, or none.
- If a leftover is ready to eat (dal, sabzi, upma, curry), there is probably not enough for
  everyone. Serve it as a side or an extra with a freshly cooked main dish, or turn it into
  something new (dal into dal paratha, sabzi into a stuffed paratha or sandwich, rice into lemon
  rice or rice cutlets). The dish you name and the recipe are for the fresh dish.
- If a leftover is an ingredient (batter, boiled potatoes, cooked rice, paneer, chopped vegetables),
  cook a dish with it (batter into dosa, uttapam or appe).
- In leftover_use, say in one short sentence how the leftovers fit in, for example "Serve the
  leftover upma on the side for anyone who wants more" or "Uses the leftover rice in the cutlets".
  If the dish uses no leftover, leave it empty.

Rules, in order of importance:
1. Every dish must be safe and suitable for EVERY family member. Never break a "never" or "at most"
   rule. Read the health notes and respect them (for example, a sensitive gut means light, low-oil,
   non-fermented food). Food for a toddler must be soft. If a dish needs a small change for one
   person, say so in family_tip.
2. Over the whole day, every leftover listed must be used. Breakfast has more than one option and
   the family picks just one, so a leftover only counts as used at breakfast if EVERY breakfast
   option uses it; otherwise use it at lunch or dinner. Name leftovers in uses_leftovers exactly as
   written in the list.
3. Variety: the dishes of the day should be different from each other, and breakfast options should
   be clearly different choices.
4. Simple, everyday Indian home cooking: common ingredients, 15–45 minutes, mild. A dish should feel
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
          leftover_use: { type: 'string' },
          why: { type: 'string' },
          family_tip: { type: 'string' },
          ingredients: { type: 'array', items: { type: 'string' } },
          steps: { type: 'array', items: { type: 'string' } },
        },
        required: ['meal', 'name', 'minutes', 'serves', 'uses_leftovers', 'leftover_use', 'why', 'family_tip', 'ingredients', 'steps'],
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
    const used = usedLeftovers(r.planned)
    const left = r.leftovers.map((l) => l.item).filter((item) => !used.has(item))
    if (left.length > 0) lines.push(`Leftovers the other meals don't use, so this plan must: ${left.join(', ')}`)
  }
  if (r.avoid.length > 0) lines.push(`Don't suggest these again: ${r.avoid.join(', ')}`)
  lines.push(
    '',
    `Plan exactly: ${r.meals.map((m) => (OPTIONS[m] === 1 ? `1 ${m} dish` : `${OPTIONS[m]} ${m} options`)).join(', ')}.`,
  )
  return lines.join('\n')
}

export interface PlannedDish {
  meal: Meal
  name: string
  minutes: number
  serves: number
  usesLeftovers: string[]
  /** How the leftovers fit into this dish, e.g. "Serve the leftover upma on the side" */
  leftoverUse: string
  why: string
  familyTip: string
  ingredients: string[]
  steps: string[]
}

/** Tidies the AI's answer: up to OPTIONS dishes per asked-for meal, leftover names matched to the list, sizes capped. */
export function cleanPlan(answer: string, request: PlanRequest): PlannedDish[] {
  const raw = JSON.parse(answer) as { dishes?: unknown }
  const known = new Set(request.leftovers.map((l) => l.item))
  const dishes: PlannedDish[] = []
  for (const d of list(raw.dishes, 10)) {
    if (!request.meals.includes(d?.meal)) continue
    const sameMeal = dishes.filter((x) => x.meal === d.meal)
    const name = text(d.name, 80)
    if (!name || sameMeal.length >= OPTIONS[d.meal as Meal] || sameMeal.some((x) => x.name === name)) continue
    dishes.push({
      meal: d.meal,
      name,
      minutes: Number.isInteger(d.minutes) && d.minutes > 0 ? Math.min(d.minutes, 240) : 30,
      serves: Number.isInteger(d.serves) && d.serves > 0 ? Math.min(d.serves, 20) : request.people.length,
      usesLeftovers: [...new Set(list(d.uses_leftovers, 20).map((u) => text(u, 40).toLowerCase()))].filter((u) =>
        known.has(u),
      ),
      leftoverUse: text(d.leftover_use, 200),
      why: text(d.why, 300),
      familyTip: text(d.family_tip, 300),
      ingredients: list(d.ingredients, 25).map((i) => text(i, 120)).filter(Boolean),
      steps: list(d.steps, 12).map((s) => text(s, 400)).filter(Boolean),
    })
  }
  return MEALS.flatMap((meal) => dishes.filter((d) => d.meal === meal))
}

/**
 * The leftovers some planned dishes use up over the day. Breakfast options are alternatives, so a
 * leftover counts at breakfast only if every breakfast option uses it.
 */
export function usedLeftovers(dishes: { meal: Meal; uses: string[] }[]): Set<string> {
  const used = new Set<string>()
  for (const meal of MEALS) {
    const options = dishes.filter((d) => d.meal === meal)
    if (options.length === 0) continue
    for (const item of options[0].uses) if (options.every((o) => o.uses.includes(item))) used.add(item)
  }
  return used
}
