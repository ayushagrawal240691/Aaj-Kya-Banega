// Where the app gets its data from, for now. Later this will come from the database.

import type { Dish, Family, Leftover } from './engine/types'
// '@family' is set in vite.config.ts: your real family during `npm run dev` if
// data/private/my-family.json exists, otherwise the made-up sample family.
import familyJson from '@family'
import dishesJson from '../../data/sample-dishes.json'
import leftoversJson from '../../data/sample-leftovers.json'

export const family = familyJson as Family
export const dishes = dishesJson as Dish[]
export const leftovers = leftoversJson as Leftover[]
