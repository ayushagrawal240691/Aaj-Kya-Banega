// Meal history: which dish was chosen for each meal. Used for variety and the "This week" view.
// When not signed in it's saved in the browser, like leftovers.

import { daysBetween } from './engine/dates'
import { MEALS } from './engine/types'
import type { Meal } from './engine/types'
import type { MealLogEntry } from './engine/variety'

/** How many days of history we keep and load */
export const HISTORY_DAYS = 14

/** Sets (or, with dishId null, clears) the dish chosen for one meal on one day. */
export function chooseMeal(history: MealLogEntry[], date: string, meal: Meal, dishId: string | null): MealLogEntry[] {
  const rest = history.filter((h) => !(h.date === date && h.meal === meal))
  return dishId ? [...rest, { date, meal, dishId }] : rest
}

/** Drops entries older than HISTORY_DAYS. */
export function recentOnly(history: MealLogEntry[], today: Date): MealLogEntry[] {
  return history.filter((h) => daysBetween(today, h.date) > -HISTORY_DAYS)
}

export const HISTORY_KEY = 'aaj-kya-banega:meals'

export function loadHistory(storage: Pick<Storage, 'getItem'>): MealLogEntry[] {
  try {
    const data: unknown = JSON.parse(storage.getItem(HISTORY_KEY) ?? '[]')
    if (!Array.isArray(data)) return []
    return data.filter(
      (h): h is MealLogEntry =>
        /^\d{4}-\d{2}-\d{2}$/.test(h?.date) && MEALS.includes(h?.meal) && typeof h?.dishId === 'string',
    )
  } catch {
    return []
  }
}

export function saveHistory(storage: Pick<Storage, 'setItem'>, history: MealLogEntry[]): void {
  storage.setItem(HISTORY_KEY, JSON.stringify(history))
}
