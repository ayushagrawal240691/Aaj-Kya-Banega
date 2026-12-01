// Helpers for the leftovers list: add, remove, dates, and saving in the browser.
// They don't touch the screen, so they're easy to test (see leftovers.test.ts).

import { daysBetween, isoDate } from './engine/dates'
import type { Dish, Leftover } from './engine/types'
import { normalizeItem, usableItems } from './leftoverItems'

/** Today + some days, as YYYY-MM-DD in local time. */
export function dateInDays(today: Date, days: number): string {
  return isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days))
}

/** Whole days from today until a YYYY-MM-DD date (negative = past). */
export function daysUntil(useBy: string, today: Date): number {
  return daysBetween(today, useBy)
}

/** Adds a leftover, using the name the dishes use ("dahi" → curd). If it's already there, it's replaced. */
export function addLeftover(list: Leftover[], leftover: Leftover): Leftover[] {
  const item = normalizeItem(leftover.item)
  if (!item) return list
  return [...list.filter((l) => l.item !== item), { ...leftover, item, quantity: leftover.quantity.trim() }]
}

export function removeLeftover(list: Leftover[], item: string): Leftover[] {
  return list.filter((l) => l.item !== item)
}

/** Every leftover that at least one dish can use (by name or by type), in dictionary order. */
export function usableLeftovers(dishes: Dish[]): string[] {
  return usableItems(dishes)
}

// ---- Saving in the browser ----
// localStorage is a small storage space each browser gives a website. Data stays on this
// device and in this browser only, until the app has sign-in and a database.

export const STORAGE_KEY = 'aaj-kya-banega:leftovers'

/** Reads saved leftovers. Anything missing or broken gives an empty list instead of a crash. */
export function loadLeftovers(storage: Pick<Storage, 'getItem'>): Leftover[] {
  try {
    const data: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(data)) return []
    return data.filter(
      (l): l is Leftover =>
        typeof l?.item === 'string' && typeof l?.quantity === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l?.useBy),
    )
  } catch {
    return []
  }
}

export function saveLeftovers(storage: Pick<Storage, 'setItem'>, list: Leftover[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(list))
}
