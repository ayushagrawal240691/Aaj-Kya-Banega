import { describe, expect, it } from 'vitest'
import { daysBetween, isoDate } from './dates'
import { scoreDish } from './suggest'
import type { Dish, Family, Leftover } from './types'
import { planDay, planOnePerMeal } from './variety'
import type { MealLogEntry } from './variety'
import sampleFamily from '../../../data/sample-family.json'
import sampleDishes from '../../../data/sample-dishes.json'
import sampleLeftovers from '../../../data/sample-leftovers.json'

const family = sampleFamily as Family
const dishes = sampleDishes as Dish[]
const leftovers = sampleLeftovers as Leftover[]
const WEDNESDAY = new Date(2026, 11, 2)

const cooked = (daysAgo: number, dishId: string, meal: MealLogEntry['meal'] = 'lunch'): MealLogEntry => ({
  date: isoDate(new Date(2026, 11, 2 - daysAgo)),
  meal,
  dishId,
})

// Without leftovers, so only the "cooked recently" rule changes the score.
const plainScore = (id: string) => scoreDish(dishes.find((d) => d.id === id)!, family, [], WEDNESDAY).score
const planned = (plan: ReturnType<typeof planDay>, meal: 'breakfast' | 'lunch' | 'dinner', id: string) =>
  plan[meal].find((s) => s.dish.id === id)

describe('dates', () => {
  it('formats and compares local dates', () => {
    expect(isoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(daysBetween(WEDNESDAY, '2026-12-01')).toBe(-1)
  })
})

describe('planDay', () => {
  it('takes most points off a dish cooked yesterday, fewer for older ones, none after a week', () => {
    const plan = (history: MealLogEntry[]) => planDay(family, dishes, [], WEDNESDAY, history, { top: 99 })
    const base = plainScore('rajma-chawal')
    expect(planned(plan([cooked(1, 'rajma-chawal')]), 'dinner', 'rajma-chawal')).toMatchObject({
      score: base - 2,
      lastCookedDaysAgo: 1,
    })
    expect(planned(plan([cooked(4, 'rajma-chawal')]), 'dinner', 'rajma-chawal')!.score).toBeCloseTo(base - 1)
    expect(planned(plan([cooked(7, 'rajma-chawal')]), 'dinner', 'rajma-chawal')!.score).toBe(base)
  })

  it("doesn't make the same dish the top pick for lunch and dinner", () => {
    const plan = planDay(family, dishes, leftovers, WEDNESDAY, [], { top: 99 })
    expect(plan.lunch[0].dish.id).toBe('khichdi')
    expect(plan.dinner[0].dish.id).not.toBe('khichdi')
    expect(plan.dinner.find((s) => s.dish.id === 'khichdi')?.alsoToday).toBe('lunch')
  })

  it('puts the dish you chose first, and counts it as taken for the other meals', () => {
    const chose = [{ date: '2026-12-02', meal: 'dinner' as const, dishId: 'aloo-paratha' }]
    const plan = planDay(family, dishes, leftovers, WEDNESDAY, chose, { top: 99 })
    expect(plan.dinner[0]).toMatchObject({ chosen: true, dish: { id: 'aloo-paratha' } })
    expect(plan.breakfast.find((s) => s.dish.id === 'aloo-paratha')).toMatchObject({
      chosen: false,
      alsoToday: 'dinner',
    })
  })
})

describe('planDay: hearts and more options', () => {
  const ids = (plan: ReturnType<typeof planDay>, meal: 'breakfast' | 'lunch' | 'dinner') =>
    plan[meal].map((s) => s.dish.id)

  it('shows fresh dishes in place of ones already seen', () => {
    const first = ids(planDay(family, dishes, [], WEDNESDAY, []), 'lunch')
    const next = ids(planDay(family, dishes, [], WEDNESDAY, [], { skip: { lunch: first } }), 'lunch')
    expect(next).toHaveLength(3)
    expect(next.some((id) => first.includes(id))).toBe(false)
  })

  it('keeps a hearted dish, first, even if it was seen before', () => {
    const first = ids(planDay(family, dishes, [], WEDNESDAY, []), 'lunch')
    const hearted = first[2]
    const plan = planDay(family, dishes, [], WEDNESDAY, [], { keep: { lunch: [hearted] }, skip: { lunch: first } })
    expect(plan.lunch[0]).toMatchObject({ kept: true, dish: { id: hearted } })
    expect(ids(plan, 'lunch').filter((id) => first.includes(id))).toEqual([hearted])
  })

  it('shows already-seen dishes again when nothing fresh is left', () => {
    const all = planDay(family, dishes, [], WEDNESDAY, [], { top: 99 }).lunch.map((s) => s.dish.id)
    const plan = planDay(family, dishes, [], WEDNESDAY, [], { skip: { lunch: all.slice(0, -1) } })
    expect(ids(plan, 'lunch')[0]).toBe(all.at(-1))
    expect(plan.lunch).toHaveLength(3)
  })

  it('shows every hearted dish, even more than three', () => {
    const all = planDay(family, dishes, [], WEDNESDAY, [], { top: 99 }).lunch.map((s) => s.dish.id)
    const plan = planDay(family, dishes, [], WEDNESDAY, [], { keep: { lunch: all.slice(0, 4) } })
    expect(plan.lunch).toHaveLength(4)
  })
})

describe('planOnePerMeal', () => {
  const today = isoDate(WEDNESDAY)
  const left = (...items: string[]): Leftover[] => items.map((item) => ({ item, quantity: '', useBy: today }))
  const usedItems = (plan: ReturnType<typeof planOnePerMeal>) =>
    new Set(Object.values(plan).flatMap((list) => list.flatMap((s) => s.leftoversUsed.map((l) => l.item))))

  it('suggests one dish per meal', () => {
    const plan = planOnePerMeal(family, dishes, [], WEDNESDAY, [])
    expect([plan.breakfast.length, plan.lunch.length, plan.dinner.length]).toEqual([1, 1, 1])
  })

  it('picks the three dishes together so they use every leftover', () => {
    for (const items of [['rice', 'roti', 'bread'], ['dal', 'paneer', 'idli'], ['curd', 'rajma', 'spinach']]) {
      const plan = planOnePerMeal(family, dishes, left(...items), WEDNESDAY, [])
      for (const item of items) expect(usedItems(plan).has(item), item).toBe(true)
    }
  })

  it('adds a dish when three are not enough for all the leftovers', () => {
    const items = ['rice', 'roti', 'bread', 'idli', 'paneer', 'rajma']
    const plan = planOnePerMeal(family, dishes, left(...items), WEDNESDAY, [])
    for (const item of items) expect(usedItems(plan).has(item), item).toBe(true)
  })

  it('keeps hearted dishes and adds one fresh dish next to them', () => {
    const first = planOnePerMeal(family, dishes, [], WEDNESDAY, []).lunch[0].dish.id
    const plan = planOnePerMeal(family, dishes, [], WEDNESDAY, [], { keep: { lunch: [first] } })
    expect(plan.lunch.map((s) => s.dish.id)[0]).toBe(first)
    expect(plan.lunch).toHaveLength(2)
  })

  it('"More options" shows a different dish for that meal', () => {
    const first = planOnePerMeal(family, dishes, [], WEDNESDAY, []).dinner[0].dish.id
    const next = planOnePerMeal(family, dishes, [], WEDNESDAY, [], { skip: { dinner: [first] } }).dinner[0].dish.id
    expect(next).not.toBe(first)
  })
})
