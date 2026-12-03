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
  dishes: Partial<Record<Meal, AiDish>>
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
    return plan?.date === date && plan.dishes && plan.seen ? plan : null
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

/** The plan with some meals' dishes replaced (More options). */
export function withDishes(plan: AiPlan, dishes: AiDish[]): AiPlan {
  const next = { ...plan, dishes: { ...plan.dishes }, seen: { ...plan.seen } }
  for (const dish of dishes) {
    next.dishes[dish.meal] = dish
    next.seen[dish.meal] = [...next.seen[dish.meal], dish.name].slice(-15)
  }
  return next
}

/** The leftovers no planned dish uses. */
export function unusedLeftovers(plan: AiPlan, leftovers: Leftover[]): string[] {
  const used = new Set(Object.values(plan.dishes).flatMap((d) => d?.usesLeftovers ?? []))
  return leftovers.map((l) => l.item).filter((item) => !used.has(item))
}

/** What to send to plan-meals: all meals, or one meal for More options. */
export function planRequest(family: Family, date: Date, leftovers: Leftover[], meals: Meal[], plan?: AiPlan | null) {
  const others = MEALS.filter((m) => !meals.includes(m))
  return {
    ...familyRules(family, date),
    leftovers: leftovers.map(({ item, quantity }) => ({ item, quantity })),
    meals,
    planned: others.flatMap((meal) => {
      const dish = plan?.dishes[meal]
      return dish ? [{ meal, name: dish.name, uses: dish.usesLeftovers }] : []
    }),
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
