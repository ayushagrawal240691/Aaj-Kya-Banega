// Today's hearts (♡ keep this dish) and "More options" swaps, per meal.
// Saved in this browser for the day, so they survive a reload; tomorrow starts fresh.

import { MEALS } from './engine/types'
import type { Meal } from './engine/types'

export interface Picks {
  /** YYYY-MM-DD the picks are for */
  date: string
  /** Hearted dish ids, per meal */
  keep: Record<Meal, string[]>
  /** Dish ids already seen and swapped out, per meal */
  skip: Record<Meal, string[]>
}

const emptyByMeal = (): Record<Meal, string[]> => ({ breakfast: [], lunch: [], dinner: [] })

export const freshPicks = (date: string): Picks => ({ date, keep: emptyByMeal(), skip: emptyByMeal() })

/** Heart a dish, or un-heart it if it's already hearted. */
export function toggleKeep(picks: Picks, meal: Meal, dishId: string): Picks {
  const kept = picks.keep[meal]
  const keep = kept.includes(dishId) ? kept.filter((id) => id !== dishId) : [...kept, dishId]
  return { ...picks, keep: { ...picks.keep, [meal]: keep } }
}

/**
 * "More options": the dishes on screen that aren't hearted get swapped out.
 * If they had all been seen before (nothing fresh was left), start over from the best dishes.
 */
export function moreOptions(picks: Picks, meal: Meal, shownIds: string[]): Picks {
  const swapping = shownIds.filter((id) => !picks.keep[meal].includes(id))
  const seen = picks.skip[meal]
  const allSeenBefore = swapping.every((id) => seen.includes(id))
  const skip = allSeenBefore ? [] : [...new Set([...seen, ...swapping])]
  return { ...picks, skip: { ...picks.skip, [meal]: skip } }
}

export const PICKS_KEY = 'aaj-kya-banega:picks'

/** Today's picks from the browser; fresh ones if none are saved or they're from another day. */
export function loadPicks(storage: Pick<Storage, 'getItem'>, date: string): Picks {
  try {
    const data = JSON.parse(storage.getItem(PICKS_KEY) ?? 'null')
    if (data?.date !== date) return freshPicks(date)
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : [])
    const picks = freshPicks(date)
    for (const meal of MEALS) {
      picks.keep[meal] = ids(data.keep?.[meal])
      picks.skip[meal] = ids(data.skip?.[meal])
    }
    return picks
  } catch {
    return freshPicks(date)
  }
}

export function savePicks(storage: Pick<Storage, 'setItem'>, picks: Picks): void {
  try {
    storage.setItem(PICKS_KEY, JSON.stringify(picks))
  } catch {
    // Storage full or blocked: picks just won't survive a reload.
  }
}
