// The leftovers dictionary (data/leftover-items.json): each leftover's name, emoji, type,
// and the other names people use for it ("dahi" → curd, "chawal" → rice).

import itemsJson from '../../data/leftover-items.json'
import { dishUsesLeftover } from './engine/suggest'
import type { ItemKinds } from './engine/suggest'
import type { Dish, LeftoverItem } from './engine/types'

export const LEFTOVER_ITEMS = itemsJson as LeftoverItem[]

/** Leftover item → its type, for the engine. */
export const ITEM_KINDS: ItemKinds = Object.fromEntries(LEFTOVER_ITEMS.map((i) => [i.item, i.kind]))

const BY_NAME = new Map(LEFTOVER_ITEMS.flatMap((i) => i.names.map((name) => [name, i.item] as const)))

/** The name the dishes use: "Dahi " → "curd". Unknown names are just tidied. */
export function normalizeItem(name: string): string {
  const tidy = name.trim().toLowerCase().replace(/\s+/g, ' ')
  return BY_NAME.get(tidy) ?? tidy
}

export function emojiFor(item: string): string {
  return LEFTOVER_ITEMS.find((i) => i.item === item)?.emoji ?? '🥡'
}

/** Leftovers that at least one dish can use, in dictionary order. */
export function usableItems(dishes: Dish[]): string[] {
  return LEFTOVER_ITEMS.map((i) => i.item).filter((item) => dishes.some((d) => dishUsesLeftover(d, item, ITEM_KINDS)))
}

/** Can any dish use this leftover? */
export function isUsable(item: string, dishes: Dish[]): boolean {
  return dishes.some((d) => dishUsesLeftover(d, item, ITEM_KINDS))
}
