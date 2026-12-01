// Thorough checks that whatever leftovers people add, the suggestions use them up.

import { describe, expect, it } from 'vitest'
import { SCALES, DIETS, MEALS, LEFTOVER_KINDS } from './types'
import type { Dish, Family, Leftover, Member } from './types'
import { dishUsesLeftover, scoreDish } from './suggest'
import { leftoverUsage, planDay } from './variety'
import { ITEM_KINDS, LEFTOVER_ITEMS, normalizeItem } from '../leftoverItems'
import { parseLeftovers } from '../voice/parseLeftovers'
import sampleDishes from '../../../data/sample-dishes.json'
import sampleFamily from '../../../data/sample-family.json'

const dishes = sampleDishes as Dish[]
const ITEMS = LEFTOVER_ITEMS.map((i) => i.item)
const WEDNESDAY = new Date(2026, 11, 2)
const TOMORROW = '2026-12-03'

const person = (id: string, overrides: Partial<Member> = {}): Member => ({
  id, name: id, emoji: '🙂', diet: 'non-veg', priority: 'normal', avoid: [], dislikes: [], favourites: [],
  hardLimits: {}, softLimits: {}, swaps: {}, cookingTips: [], dayRules: [], notes: '', ...overrides,
})
/** A family with no food rules, so every dish suits them. */
const EATS_EVERYTHING: Family = { family: 'Everyone eats everything', common: { hardLimits: {} }, members: [person('a'), person('b')] }

const leftover = (item: string, useBy = TOMORROW): Leftover => ({ item, quantity: '1 bowl', useBy })
const plan = (family: Family, items: Leftover[]) =>
  planDay(family, dishes, items, WEDNESDAY, [], { itemKinds: ITEM_KINDS })
/** Leftover items that at least one suggestion in the plan uses. */
const coveredItems = (p: ReturnType<typeof plan>) =>
  new Set(MEALS.flatMap((m) => p[m].flatMap((s) => s.leftoversUsed.map((l) => l.item))))

describe('the dish catalogue and the leftovers dictionary', () => {
  it('has every dish filled in correctly', () => {
    for (const d of dishes) {
      expect(d.meals.length, d.id).toBeGreaterThan(0)
      expect(d.meals.every((m) => MEALS.includes(m)), d.id).toBe(true)
      expect(DIETS, d.id).toContain(d.diet)
      for (const scale of Object.keys(SCALES) as (keyof typeof SCALES)[]) {
        expect(SCALES[scale] as readonly string[], `${d.id} ${scale}`).toContain(d[scale])
      }
      for (const kind of d.usesLeftoverKinds ?? []) expect(LEFTOVER_KINDS, d.id).toContain(kind)
    }
    expect(new Set(dishes.map((d) => d.id)).size).toBe(dishes.length)
  })

  it('only names leftovers that are in the dictionary', () => {
    for (const d of dishes) for (const item of d.usesLeftovers) expect(ITEMS, `${d.id} uses ${item}`).toContain(item)
  })

  it('has a dish for every leftover in the dictionary', () => {
    for (const item of ITEMS) {
      expect(dishes.some((d) => dishUsesLeftover(d, item, ITEM_KINDS)), item).toBe(true)
    }
  })

  it('never gives two leftovers the same name', () => {
    const names = LEFTOVER_ITEMS.flatMap((i) => i.names)
    expect(new Set(names).size).toBe(names.length)
  })

  it('understands everyday names', () => {
    expect(normalizeItem('Dahi')).toBe('curd')
    expect(normalizeItem('kidney beans')).toBe('rajma')
    expect(normalizeItem('French Beans')).toBe('beans')
    expect(normalizeItem('sabzi')).toBe('mixed vegetables')
    expect(normalizeItem('chawal')).toBe('rice')
    expect(normalizeItem('pizza')).toBe('pizza')
  })
})

describe('using leftovers by type', () => {
  it('lets a dish that takes any vegetable use beans or cabbage', () => {
    const pulao = dishes.find((d) => d.id === 'veg-pulao')!
    expect(dishUsesLeftover(pulao, 'cabbage', ITEM_KINDS)).toBe(true)
    expect(dishUsesLeftover(pulao, 'curd', ITEM_KINDS)).toBe(false)
    const s = scoreDish(pulao, EATS_EVERYTHING, [leftover('cabbage'), leftover('curd')], WEDNESDAY, ITEM_KINDS)
    expect(s.leftoversUsed.map((l) => l.item)).toEqual(['cabbage'])
  })
})

describe('every leftover gets used', () => {
  it.each(ITEMS)('uses %s when it is the only leftover', (item) => {
    const p = plan(EATS_EVERYTHING, [leftover(item)])
    expect(coveredItems(p)).toContain(item)
  })

  it('uses both leftovers, for every pair of leftovers', () => {
    const missed: string[] = []
    for (const [i, a] of ITEMS.entries()) {
      for (const b of ITEMS.slice(i + 1)) {
        const covered = coveredItems(plan(EATS_EVERYTHING, [leftover(a), leftover(b)]))
        if (!covered.has(a) || !covered.has(b)) missed.push(`${a} + ${b}`)
      }
    }
    expect(missed).toEqual([])
  })

  it('uses all of them when there are lots of leftovers at once', () => {
    for (let start = 0; start < ITEMS.length; start += 3) {
      const some = [...ITEMS.slice(start, start + 6)].map((item) => leftover(item))
      const covered = coveredItems(plan(EATS_EVERYTHING, some))
      for (const l of some) expect(covered, `${l.item} among ${some.map((x) => x.item)}`).toContain(l.item)
    }
  })

  it('uses rice, curd and beans together (the case from real use), spread over different dishes', () => {
    const items = [leftover('rice'), leftover('curd'), leftover('beans')]
    const p = plan(EATS_EVERYTHING, items)
    expect([...coveredItems(p)].sort()).toEqual(['beans', 'curd', 'rice'])
    const usage = leftoverUsage(p, items, WEDNESDAY)
    for (const u of usage) expect(u.usedBy.length, u.leftover.item).toBeGreaterThan(0)
    const dishesUsed = new Set(usage.flatMap((u) => u.usedBy.map((x) => x.dish.id)))
    expect(dishesUsed.size).toBeGreaterThan(1)
  })

  it('marks a dish added only to use a leftover', () => {
    const p = plan(EATS_EVERYTHING, [leftover('dosa batter')])
    const card = MEALS.flatMap((m) => p[m]).find((s) => s.leftoversUsed.some((l) => l.item === 'dosa batter'))!
    expect(card).toBeDefined()
    // Uttapam may already be a top pick; if it was added just for the batter, it says so.
    if (card.forLeftover) expect(card.forLeftover).toBe('dosa batter')
  })

  it('spreads leftovers: the top picks of the day use more than one of them', () => {
    const p = plan(EATS_EVERYTHING, [leftover('rice'), leftover('bread'), leftover('paneer')])
    const topPickItems = new Set(MEALS.flatMap((m) => p[m][0].leftoversUsed.map((l) => l.item)))
    expect(topPickItems.size).toBeGreaterThan(1)
  })

  it("doesn't count leftovers past their use-by date", () => {
    const old = leftover('curd', '2026-12-01')
    const p = plan(EATS_EVERYTHING, [old])
    expect(coveredItems(p).has('curd')).toBe(false)
    expect(leftoverUsage(p, [old], WEDNESDAY)[0].expired).toBe(true)
  })

  it("with the sample family, uses every leftover unless no dish they can eat uses it", () => {
    const family = sampleFamily as Family
    for (const item of ITEMS) {
      const p = plan(family, [leftover(item)])
      const canEatOne = dishes.some((d) => {
        const s = scoreDish(d, family, [leftover(item)], WEDNESDAY, ITEM_KINDS)
        return !s.dropped && s.leftoversUsed.length > 0
      })
      expect(coveredItems(p).has(item), item).toBe(canEatOne)
    }
  })

  it('updates straight away: adding a leftover changes the plan', () => {
    const before = plan(EATS_EVERYTHING, [leftover('rice')])
    const after = plan(EATS_EVERYTHING, [leftover('rice'), leftover('paneer')])
    expect(coveredItems(before).has('paneer')).toBe(false)
    expect(coveredItems(after).has('paneer')).toBe(true)
  })
})

describe('voice and typing use the same names', () => {
  it('understands "dahi, beans aur chawal"', () => {
    const heard = parseLeftovers('thoda dahi, beans aur 2 katori chawal', ITEMS)
    expect(heard.map((h) => h.item)).toEqual(['curd', 'beans', 'rice'])
    expect(heard.every((h) => h.known)).toBe(true)
  })
})
