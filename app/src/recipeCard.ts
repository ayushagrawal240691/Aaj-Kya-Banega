// What the recipe screen shows, for a dish from the app's list or one planned by AI.

import type { PlannedSuggestion } from './engine/variety'
import { recipeFor } from './recipes'

/** Everything the recipe screen shows, for a dish from the app's list or one planned by AI. */
export interface RecipeCard {
  name: string
  minutes: number
  serves?: number
  /** Leftovers it uses up */
  leftovers: string[]
  /** "For your family": cooking tips and who it isn't for */
  family: string[]
  /** Why it was suggested (AI dishes) */
  why?: string
  ingredients: string[]
  steps: string[]
  /** Planned by AI (shows a note that the recipe is AI-written) */
  ai?: boolean
}

/** A dish from the app's list, as a recipe card. */
export function recipeCardFor(s: PlannedSuggestion): RecipeCard {
  const recipe = recipeFor(s.dish.id)
  return {
    name: s.dish.name,
    minutes: s.dish.minutes,
    serves: recipe?.serves,
    leftovers: s.leftoversUsed.map((l) => l.item),
    family: [
      ...s.tips.map((tip) => `💡 ${tip}`),
      ...s.notFor.map(({ member, reasons }) => `🚫 Not for ${member.name}: ${reasons.join(', ').toLowerCase()}`),
    ],
    ingredients: recipe?.ingredients ?? [],
    steps: recipe?.steps ?? [],
  }
}
