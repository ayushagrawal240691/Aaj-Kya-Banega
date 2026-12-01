import { describe, expect, it } from 'vitest'
import { chooseMeal, HISTORY_KEY, loadHistory, recentOnly, saveHistory } from './history'
import type { MealLogEntry } from './engine/variety'

const poha: MealLogEntry = { date: '2026-12-02', meal: 'breakfast', dishId: 'poha' }

describe('chooseMeal', () => {
  it('sets, replaces and clears the dish for a meal', () => {
    const one = chooseMeal([], '2026-12-02', 'breakfast', 'poha')
    expect(one).toEqual([poha])
    expect(chooseMeal(one, '2026-12-02', 'breakfast', 'upma')).toEqual([{ ...poha, dishId: 'upma' }])
    expect(chooseMeal(one, '2026-12-02', 'breakfast', null)).toEqual([])
  })

  it('leaves other meals and days alone', () => {
    const lunch: MealLogEntry = { date: '2026-12-02', meal: 'lunch', dishId: 'khichdi' }
    const yesterday: MealLogEntry = { ...poha, date: '2026-12-01' }
    expect(chooseMeal([lunch, yesterday], '2026-12-02', 'breakfast', 'poha')).toEqual([lunch, yesterday, poha])
  })
})

describe('recentOnly', () => {
  it('keeps the last 14 days', () => {
    const today = new Date(2026, 11, 20)
    const old: MealLogEntry = { ...poha, date: '2026-12-06' } // 14 days ago
    const recent: MealLogEntry = { ...poha, date: '2026-12-07' } // 13 days ago
    expect(recentOnly([old, recent], today)).toEqual([recent])
  })
})

describe('saving in the browser', () => {
  it('saves and loads, ignoring broken data', () => {
    const data: Record<string, string> = {}
    const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) }
    saveHistory(storage, [poha])
    expect(loadHistory(storage)).toEqual([poha])
    data[HISTORY_KEY] = '[{"date":"yesterday","meal":"brunch"}]'
    expect(loadHistory(storage)).toEqual([])
  })
})
