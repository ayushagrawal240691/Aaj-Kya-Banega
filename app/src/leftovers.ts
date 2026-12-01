// Helpers for the leftovers list: add, remove, dates, and saving in the browser.
// They don't touch the screen, so they're easy to test (see leftovers.test.ts).

import type { Dish, Leftover } from './engine/types'

/** Today + some days, as YYYY-MM-DD in local time (toISOString would use UTC and can be a day off). */
export function dateInDays(today: Date, days: number): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Whole days from today until a YYYY-MM-DD date (negative = past). */
export function daysUntil(useBy: string, today: Date): number {
  const [y, m, d] = useBy.split('-').map(Number)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / 86_400_000)
}

/** Adds a leftover. If the item is already there, it's replaced instead of added twice. */
export function addLeftover(list: Leftover[], leftover: Leftover): Leftover[] {
  const item = leftover.item.trim().toLowerCase()
  if (!item) return list
  return [...list.filter((l) => l.item !== item), { ...leftover, item, quantity: leftover.quantity.trim() }]
}

export function removeLeftover(list: Leftover[], item: string): Leftover[] {
  return list.filter((l) => l.item !== item)
}

/** Every leftover that at least one dish knows how to use, A to Z. */
export function usableLeftovers(dishes: Dish[]): string[] {
  return [...new Set(dishes.flatMap((d) => d.usesLeftovers))].sort()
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
