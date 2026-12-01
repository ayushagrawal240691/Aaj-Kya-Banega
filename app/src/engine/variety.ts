// Variety: plan a whole day so dishes don't repeat.
// - Dishes cooked in the last week score lower (yesterday the most).
// - A dish that's already today's pick for one meal goes below the other options for the other meals.
// - The dish you chose to cook for a meal ("Cook this") is shown first for that meal.

import { daysBetween, isoDate } from './dates'
import { scoreDish } from './suggest'
import type { Suggestion } from './suggest'
import { MEALS } from './types'
import type { Dish, Family, Leftover, Meal } from './types'

/** One meal that was cooked: which dish, which meal, which day (YYYY-MM-DD). */
export interface MealLogEntry {
  date: string
  meal: Meal
  dishId: string
}

// Starting values, like POINTS in suggest.ts. Tune as we learn.
export const VARIETY = {
  /** Points off for a dish cooked yesterday; less for each day further back */
  recentlyCooked: -2,
  /** How far back to look, in days */
  lookBackDays: 7,
}

export interface PlannedSuggestion extends Suggestion {
  /** You chose to cook this for this meal today */
  chosen: boolean
  /** Days since it was last cooked (1 = yesterday), if within the last week */
  lastCookedDaysAgo?: number
  /** The other meal today this dish is already picked for */
  alsoToday?: Meal
}

/** Suggestions for breakfast, lunch and dinner on `date`, taking recent meals into account. */
export function planDay(
  family: Family,
  dishes: Dish[],
  leftovers: Leftover[],
  date: Date,
  history: MealLogEntry[],
  top = 3,
): Record<Meal, PlannedSuggestion[]> {
  const today = isoDate(date)
  const chosenToday = new Map(history.filter((h) => h.date === today).map((h) => [h.meal, h.dishId]))
  // Dish id → the meal it's already picked for today (chosen, or the top suggestion)
  const pickedToday = new Map([...chosenToday].map(([meal, dishId]) => [dishId, meal]))

  function withVariety(s: Suggestion, meal: Meal): PlannedSuggestion {
    let score = s.score
    let lastCookedDaysAgo: number | undefined

    for (const entry of history.filter((h) => h.dishId === s.dish.id)) {
      const daysAgo = -daysBetween(date, entry.date)
      if (daysAgo < 1 || daysAgo >= VARIETY.lookBackDays) continue
      score += (VARIETY.recentlyCooked * (VARIETY.lookBackDays - daysAgo)) / (VARIETY.lookBackDays - 1)
      lastCookedDaysAgo = Math.min(lastCookedDaysAgo ?? daysAgo, daysAgo)
    }

    const chosen = chosenToday.get(meal) === s.dish.id
    const otherMeal = pickedToday.get(s.dish.id)
    const alsoToday = !chosen && otherMeal && otherMeal !== meal ? otherMeal : undefined

    return { ...s, score, chosen, lastCookedDaysAgo, alsoToday }
  }

  const plan = {} as Record<Meal, PlannedSuggestion[]>
  for (const meal of MEALS) {
    plan[meal] = dishes
      .filter((d) => d.meals.includes(meal))
      .map((d) => scoreDish(d, family, leftovers, date))
      .filter((s) => !s.dropped)
      .map((s) => withVariety(s, meal))
      // Your choice first; dishes already picked for another meal today last; then by score, then quickest.
      .sort(
        (a, b) =>
          Number(b.chosen) - Number(a.chosen) ||
          Number(Boolean(a.alsoToday)) - Number(Boolean(b.alsoToday)) ||
          b.score - a.score ||
          a.dish.minutes - b.dish.minutes,
      )
      .slice(0, top)

    const first = plan[meal][0]
    if (first && !pickedToday.has(first.dish.id)) pickedToday.set(first.dish.id, meal)
  }
  return plan
}
