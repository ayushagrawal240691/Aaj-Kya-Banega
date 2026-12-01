import { describe, expect, it } from 'vitest'
import {
  addLeftover, dateInDays, daysUntil, loadLeftovers, removeLeftover, saveLeftovers, STORAGE_KEY, usableLeftovers,
} from './leftovers'
import type { Dish, Leftover } from './engine/types'

const TODAY = new Date(2026, 11, 31, 23, 30) // 31 Dec 2026, late at night

/** A pretend localStorage, so tests don't need a browser. */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  }
}

describe('dates', () => {
  it('counts days in local time, across the end of the year', () => {
    expect(dateInDays(TODAY, 0)).toBe('2026-12-31')
    expect(dateInDays(TODAY, 1)).toBe('2027-01-01')
    expect(daysUntil('2027-01-01', TODAY)).toBe(1)
    expect(daysUntil('2026-12-30', TODAY)).toBe(-1)
  })
})

describe('adding and removing', () => {
  const rice: Leftover = { item: 'rice', quantity: '2 bowls', useBy: '2027-01-01' }

  it('adds a leftover, tidying the name', () => {
    expect(addLeftover([], { item: '  Rice ', quantity: ' 1 bowl ', useBy: '2027-01-01' })).toEqual([
      { item: 'rice', quantity: '1 bowl', useBy: '2027-01-01' },
    ])
  })

  it('replaces an item that is already there instead of adding it twice', () => {
    const updated = addLeftover([rice], { item: 'rice', quantity: '1 bowl', useBy: '2027-01-02' })
    expect(updated).toEqual([{ item: 'rice', quantity: '1 bowl', useBy: '2027-01-02' }])
  })

  it('uses the name the dishes use', () => {
    expect(addLeftover([], { item: 'Dahi', quantity: '', useBy: '2027-01-01' })[0].item).toBe('curd')
    expect(addLeftover([], { item: ' chawal ', quantity: '', useBy: '2027-01-01' })[0].item).toBe('rice')
  })

  it('ignores an empty name', () => {
    expect(addLeftover([rice], { item: '  ', quantity: '', useBy: '2027-01-01' })).toEqual([rice])
  })

  it('removes by item', () => {
    expect(removeLeftover([rice], 'rice')).toEqual([])
  })
})

describe('usableLeftovers', () => {
  it('lists each leftover the dishes can use, by name or by type, once', () => {
    const dishes = [{ usesLeftovers: ['roti', 'dal'] }, { usesLeftovers: ['dal'] }] as Dish[]
    expect(usableLeftovers(dishes)).toEqual(['roti', 'dal'])
    const anyVegetable = [{ usesLeftovers: [], usesLeftoverKinds: ['vegetable'] }] as unknown as Dish[]
    expect(usableLeftovers(anyVegetable)).toContain('beans')
    expect(usableLeftovers(anyVegetable)).not.toContain('curd')
  })
})

describe('saving in the browser', () => {
  it('saves and loads the same list', () => {
    const storage = fakeStorage()
    const list: Leftover[] = [{ item: 'dal', quantity: '', useBy: '2027-01-01' }]
    saveLeftovers(storage, list)
    expect(loadLeftovers(storage)).toEqual(list)
  })

  it('gives an empty list when nothing is saved or the data is broken', () => {
    expect(loadLeftovers(fakeStorage())).toEqual([])
    expect(loadLeftovers(fakeStorage({ [STORAGE_KEY]: 'not json' }))).toEqual([])
    expect(loadLeftovers(fakeStorage({ [STORAGE_KEY]: '[{"item": 5}]' }))).toEqual([])
  })
})
