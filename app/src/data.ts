// Where the app gets the family and dishes from, for now. Later this will come from the database.
// Leftovers are added on the screen and saved in the browser (see leftovers.ts).

import type { Dish, Family } from './engine/types'
// '@family' is set in vite.config.ts: your real family during `npm run dev` if
// data/private/my-family.json exists, otherwise the made-up sample family.
import familyJson from '@family'
import dishesJson from '../../data/sample-dishes.json'

export const family = familyJson as Family
export const dishes = dishesJson as Dish[]
