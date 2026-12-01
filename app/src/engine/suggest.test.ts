// Automated tests for the suggestion engine. Run them with `npm test`.
// Each test builds a tiny family and dish, so it's easy to see which rule is being checked.

import { describe, expect, it } from 'vitest'
import { scoreDish, suggest } from './suggest'
import type { Dish, Family, Leftover, Member } from './types'
import sampleFamily from '../../../data/sample-family.json'
import sampleDishes from '../../../data/sample-dishes.json'
import sampleLeftovers from '../../../data/sample-leftovers.json'

const TUESDAY = new Date(2026, 11, 1) // 1 Dec 2026 (months count from 0 in JavaScript)
const WEDNESDAY = new Date(2026, 11, 2)

function member(overrides: Partial<Member> = {}): Member {
  return {
    id: 'm', name: 'Member', emoji: '🙂', diet: 'non-veg', priority: 'normal',
    avoid: [], dislikes: [], favourites: [], hardLimits: {}, softLimits: {},
    swaps: {}, cookingTips: [], dayRules: [], notes: '',
    ...overrides,
  }
}

function dish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: 'dish', name: 'Dish', meals: ['lunch'], diet: 'veg', ingredients: [], usesLeftovers: [],
    minutes: 20, spice: 'mild', texture: 'soft', oil: 'low', lactose: 'none',
    fermentation: 'none', cholesterol: 'low', gutLoad: 'light',
    ...overrides,
  }
}

function family(members: Member[], common: Family['common'] = { hardLimits: {} }): Family {
  return { family: 'Test family', common, members }
}

const notForNames = (d: Dish, f: Family, date = WEDNESDAY) =>
  scoreDish(d, f, [], date).notFor.map((n) => n.member.name)

describe('diet', () => {
  it('lets people eat dishes of their own diet or stricter', () => {
    const f = family([member({ name: 'Veggie', diet: 'veg' }), member({ name: 'Eggy', diet: 'eggetarian' })])
    expect(notForNames(dish({ diet: 'eggetarian' }), f)).toEqual(['Veggie'])
    expect(notForNames(dish({ diet: 'jain' }), f)).toEqual([])
  })
})

describe('avoid and swaps', () => {
  it('rules a dish out when it has something the person avoids', () => {
    const f = family([member({ name: 'Rohan', avoid: ['peanuts'] })])
    const result = scoreDish(dish({ ingredients: ['rice', 'peanuts'] }), f, [], WEDNESDAY)
    expect(result.notFor[0].reasons).toEqual(['Has peanuts'])
  })

  it('keeps the dish and adds a tip when there is a swap', () => {
    const f = family([member({ name: 'Dadu', avoid: ['milk'], swaps: { milk: 'lactose-free milk' } })])
    const result = scoreDish(dish({ ingredients: ['milk'] }), f, [], WEDNESDAY)
    expect(result.suits).toHaveLength(1)
    expect(result.tips).toContain('Dadu: use lactose-free milk instead of milk')
  })
})

describe('hard limits', () => {
  it("rules a dish out when it goes over the person's limit", () => {
    const f = family([member({ name: 'Toddler', hardLimits: { texture: 'regular' } })])
    expect(notForNames(dish({ texture: 'hard' }), f)).toEqual(['Toddler'])
    expect(notForNames(dish({ texture: 'regular' }), f)).toEqual([])
  })

  it('applies family-wide limits to everyone', () => {
    const f = family([member({ name: 'A' }), member({ name: 'B' })], { hardLimits: { spice: 'mild' } })
    const result = scoreDish(dish({ spice: 'medium' }), f, [], WEDNESDAY)
    expect(result.suits).toEqual([])
    expect(result.notFor[0].reasons).toEqual(['Too spicy'])
  })
})

describe('day rules', () => {
  it('only apply on the days they name', () => {
    const f = family([member({ name: 'Papa', dayRules: [{ days: ['tue'], avoid: ['eggs'] }] })])
    const eggs = dish({ diet: 'eggetarian', ingredients: ['eggs'] })
    expect(scoreDish(eggs, f, [], TUESDAY).notFor[0].reasons).toEqual(['No eggs on Tuesdays'])
    expect(notForNames(eggs, f, WEDNESDAY)).toEqual([])
  })
})

describe('dropping dishes', () => {
  it("drops a dish that doesn't suit a high-priority member", () => {
    const f = family([
      member({ name: 'First', priority: 'high', avoid: ['mutton'] }),
      member({ name: 'B' }), member({ name: 'C' }),
    ])
    expect(scoreDish(dish({ ingredients: ['mutton'] }), f, [], WEDNESDAY).dropped).toBe(true)
  })

  it('drops a dish that suits fewer than half the family', () => {
    const f = family([member({ diet: 'veg' }), member({ diet: 'veg' }), member()])
    expect(scoreDish(dish({ diet: 'non-veg' }), f, [], WEDNESDAY).dropped).toBe(true)
  })
})

describe('scoring', () => {
  it('counts a high-priority member three times', () => {
    expect(scoreDish(dish(), family([member()]), [], WEDNESDAY).score).toBe(1)
    expect(scoreDish(dish(), family([member({ priority: 'high' })]), [], WEDNESDAY).score).toBe(3)
  })

  it('takes points off for each level over a soft limit, three times as much for high priority', () => {
    const oily = dish({ oil: 'high' }) // two levels over 'low'
    expect(scoreDish(oily, family([member({ softLimits: { oil: 'low' } })]), [], WEDNESDAY).score).toBe(0)
    const high = member({ priority: 'high', softLimits: { oil: 'low' } })
    expect(scoreDish(oily, family([high]), [], WEDNESDAY).score).toBe(0)
    expect(scoreDish(dish({ oil: 'medium' }), family([high]), [], WEDNESDAY).score).toBe(1.5)
  })

  it('adds a point for favourites and takes half off per dislike', () => {
    const f = family([member({ favourites: ['dish'], dislikes: ['lauki'] })])
    expect(scoreDish(dish({ ingredients: ['lauki'] }), f, [], WEDNESDAY).score).toBe(1.5)
  })

  it('rewards using leftovers, more if they need using soon, and ignores expired ones', () => {
    const f = family([member()])
    const d = dish({ usesLeftovers: ['rice'] })
    const rice = (useBy: string): Leftover[] => [{ item: 'rice', quantity: '1 bowl', useBy }]
    expect(scoreDish(d, f, rice('2026-12-03'), TUESDAY).score).toBe(1 + 2) // in 2 days
    expect(scoreDish(d, f, rice('2026-12-02'), TUESDAY).score).toBe(1 + 2 + 1) // tomorrow
    expect(scoreDish(d, f, rice('2026-11-30'), TUESDAY).score).toBe(1) // expired
  })
})

describe('with the sample data', () => {
  const f = sampleFamily as Family
  const dishes = sampleDishes as Dish[]
  const leftovers = sampleLeftovers as Leftover[]

  it('suggests khichdi first for lunch: light, soft, and uses up rice and dal', () => {
    expect(suggest('lunch', f, dishes, leftovers, WEDNESDAY)[0].dish.id).toBe('khichdi')
  })

  it("never suggests a dish that doesn't suit Dadu, the high-priority member", () => {
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      for (const s of suggest(meal, f, dishes, leftovers, TUESDAY, 99)) {
        expect(s.suits.map((m) => m.id)).toContain('dadu')
      }
    }
  })

  it('explains why poha is not for Rohan', () => {
    const poha = scoreDish(dishes.find((d) => d.id === 'poha')!, f, leftovers, WEDNESDAY)
    expect(poha.notFor).toEqual([expect.objectContaining({ reasons: ['Has peanuts'] })])
  })
})
