import { describe, expect, it } from 'vitest'
import { dishes } from './data'
import { RECIPES, recipeFor, videoLink } from './recipes'

describe('recipes', () => {
  it('has a recipe for every dish', () => {
    const missing = dishes.filter((d) => !recipeFor(d.id)).map((d) => d.id)
    expect(missing).toEqual([])
  })

  it('has no recipe for a dish that does not exist (catches typos in ids)', () => {
    const ids = new Set(dishes.map((d) => d.id))
    expect(Object.keys(RECIPES).filter((id) => !ids.has(id))).toEqual([])
  })

  it('every recipe has ingredients and steps', () => {
    for (const recipe of Object.values(RECIPES)) {
      expect(recipe.serves).toBeGreaterThan(0)
      expect(recipe.ingredients.length).toBeGreaterThan(0)
      expect(recipe.steps.length).toBeGreaterThan(0)
    }
  })

  it('links to a video search for the dish', () => {
    expect(videoLink('Dal Palak with Rice')).toBe(
      'https://www.youtube.com/results?search_query=Dal%20Palak%20with%20Rice%20recipe',
    )
  })
})
