// How to cook each dish (data/recipes.json), keyed by dish id.
// Recipes are written mild and low-oil; each family member's cooking tips are shown alongside.

import recipesJson from '../../data/recipes.json'

export interface Recipe {
  serves: number
  ingredients: string[]
  steps: string[]
}

export const RECIPES = recipesJson as Record<string, Recipe>

export function recipeFor(dishId: string): Recipe | undefined {
  return RECIPES[dishId]
}

/** A YouTube search for the dish, for anyone who'd rather watch than read. */
export function videoLink(dishName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${dishName} recipe`)}`
}
