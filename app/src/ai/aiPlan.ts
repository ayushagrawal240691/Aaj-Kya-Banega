// The AI's plan for today: one dish per meal, planned by the server function plan-meals.
// Kept in this browser for today, so it doesn't cost another AI use when the page reloads.

import { callFunction } from './callFunction'
import { MEALS } from '../engine/types'
import type { Family, Leftover, Meal } from '../engine/types'
import { familyRules } from './familyRules'

/** One dish the AI planned (the server's PlannedDish). */
export interface AiDish {
  meal: Meal
  name: string
  minutes: number
  serves: number
  usesLeftovers: string[]
  /** How the leftovers fit in, e.g. "Serve the leftover upma on the side" */
  leftoverUse: string
  why: string
  familyTip: string
  ingredients: string[]
  steps: string[]
}

export interface AiPlan {
  date: string
  /** The leftovers it was planned for, to notice when they change */
  leftovers: string
  /** Showing the AI plan (true) or the app's own suggestions (false) */
  showing: boolean
  /** The dishes per meal: 2 options for breakfast (pick one), 1 for lunch and dinner */
  dishes: Partial<Record<Meal, AiDish[]>>
  /** Dish names already shown per meal, so More options doesn't repeat them */
  seen: Record<Meal, string[]>
}

const KEY = 'aaj-kya-banega:ai-plan'

/** A short text that changes whenever the leftovers do. */
export function leftoversKey(leftovers: Leftover[]): string {
  return leftovers
    .map((l) => `${l.item}:${l.quantity}`)
    .sort()
    .join('|')
}

export function loadAiPlan(storage: Storage, date: string): AiPlan | null {
  try {
    const plan = JSON.parse(storage.getItem(KEY) ?? 'null') as AiPlan | null
    // Plans saved before breakfast had 2 options kept one dish per meal, not a list: drop those.
    const fits = plan?.dishes && Object.values(plan.dishes).every(Array.isArray) && plan.seen
    return plan?.date === date && fits ? plan : null
  } catch {
    return null
  }
}

export function saveAiPlan(storage: Storage, plan: AiPlan | null) {
  try {
    if (plan) storage.setItem(KEY, JSON.stringify(plan))
    else storage.removeItem(KEY)
  } catch {
    // Private browsing or full storage: the plan just isn't remembered.
  }
}

/** A new plan from the AI's dishes. */
export function newAiPlan(date: string, leftovers: Leftover[], dishes: AiDish[]): AiPlan {
  const plan: AiPlan = {
    date,
    leftovers: leftoversKey(leftovers),
    showing: true,
    dishes: {},
    seen: { breakfast: [], lunch: [], dinner: [] },
  }
  return withDishes(plan, dishes)
}

/** The plan with the meals in `dishes` replaced by them (More options). */
export function withDishes(plan: AiPlan, dishes: AiDish[]): AiPlan {
  const next = { ...plan, dishes: { ...plan.dishes }, seen: { ...plan.seen } }
  for (const meal of MEALS) {
    const fresh = dishes.filter((d) => d.meal === meal)
    if (fresh.length === 0) continue
    next.dishes[meal] = fresh
    next.seen[meal] = [...next.seen[meal], ...fresh.map((d) => d.name)].slice(-15)
  }
  return next
}

/**
 * The leftovers the day's plan doesn't use up. Breakfast options are alternatives (you cook one),
 * so a leftover counts at breakfast only if every breakfast option uses it.
 */
export function unusedLeftovers(plan: AiPlan, leftovers: Leftover[]): string[] {
  const used = (item: string) =>
    MEALS.some((meal) => {
      const options = plan.dishes[meal] ?? []
      return options.length > 0 && options.every((d) => d.usesLeftovers.includes(item))
    })
  return leftovers.map((l) => l.item).filter((item) => !used(item))
}

/** What to send to plan-meals: all meals, or one meal for More options. */
export function planRequest(family: Family, date: Date, leftovers: Leftover[], meals: Meal[], plan?: AiPlan | null) {
  const others = MEALS.filter((m) => !meals.includes(m))
  return {
    ...familyRules(family, date),
    leftovers: leftovers.map(({ item, quantity }) => ({ item, quantity })),
    meals,
    planned: others.flatMap((meal) =>
      (plan?.dishes[meal] ?? []).map((dish) => ({ meal, name: dish.name, uses: dish.usesLeftovers })),
    ),
    avoid: meals.flatMap((meal) => plan?.seen[meal] ?? []),
  }
}

/** Asks the AI for dishes. Throws an Error with a friendly message. */
export async function askAiForDishes(request: ReturnType<typeof planRequest>, cancel?: AbortSignal): Promise<AiDish[]> {
  const answer = await callFunction<{ dishes?: AiDish[] }>('plan-meals', request, {
    cancel,
    unreachable: "Couldn't reach the AI planner. Check your internet and try again.",
  })
  if (!answer.dishes?.length) throw new Error("The AI didn't plan anything. Try again.")
  return answer.dishes
}
