import { describe, expect, it } from 'vitest'
import type { Family, Leftover } from '../engine/types'
import type { AiDish } from './aiPlan'
import { leftoversKey, loadAiPlan, newAiPlan, planRequest, saveAiPlan, unusedLeftovers, withDishes } from './aiPlan'

const dish = (meal: AiDish['meal'], name: string, uses: string[] = []): AiDish => ({
  meal, name, minutes: 20, serves: 4, usesLeftovers: uses, leftoverUse: '', why: '', familyTip: '', ingredients: [], steps: [],
})
const leftovers: Leftover[] = [
  { item: 'rice', quantity: '1 bowl', useBy: '2026-12-03' },
  { item: 'dal', quantity: '', useBy: '2026-12-03' },
]
const family: Family = {
  family: 'Test',
  common: { hardLimits: {} },
  members: [{
    id: 'a', name: 'Someone', emoji: '🙂', diet: 'veg', priority: 'normal', avoid: [], dislikes: [], favourites: [],
    hardLimits: {}, softLimits: {}, swaps: {}, cookingTips: [], dayRules: [], notes: '',
  }],
}

class MemoryStorage {
  data = new Map<string, string>()
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, v: string) => void this.data.set(k, v)
  removeItem = (k: string) => void this.data.delete(k)
}

describe('AI plan', () => {
  it('remembers the dishes and the names shown, per meal', () => {
    let plan = newAiPlan('2026-12-03', leftovers, [dish('breakfast', 'Poha'), dish('lunch', 'Khichdi', ['rice', 'dal'])])
    plan = withDishes(plan, [dish('breakfast', 'Upma'), dish('breakfast', 'Dosa')])
    expect(plan.dishes.breakfast?.map((d) => d.name)).toEqual(['Upma', 'Dosa'])
    expect(plan.dishes.lunch?.map((d) => d.name)).toEqual(['Khichdi'])
    expect(plan.seen.breakfast).toEqual(['Poha', 'Upma', 'Dosa'])
    expect(plan.showing).toBe(true)
  })

  it('finds leftovers no dish uses', () => {
    const plan = newAiPlan('2026-12-03', leftovers, [dish('lunch', 'Fried rice', ['rice'])])
    expect(unusedLeftovers(plan, leftovers)).toEqual(['dal'])
  })

  it('counts a leftover at breakfast only if both breakfast options use it', () => {
    const plan = newAiPlan('2026-12-03', leftovers, [
      dish('breakfast', 'Dal Paratha', ['dal', 'rice']),
      dish('breakfast', 'Dal Chilla', ['dal']),
    ])
    expect(unusedLeftovers(plan, leftovers)).toEqual(['rice'])
  })

  it('notices when the leftovers change, whatever the order', () => {
    expect(leftoversKey([...leftovers].reverse())).toBe(leftoversKey(leftovers))
    expect(leftoversKey(leftovers.slice(1))).not.toBe(leftoversKey(leftovers))
  })

  it('asks for one meal with the others planned and seen dishes to avoid', () => {
    const plan = newAiPlan('2026-12-03', leftovers, [dish('breakfast', 'Poha'), dish('lunch', 'Khichdi', ['rice'])])
    const request = planRequest(family, new Date(2026, 11, 3), leftovers, ['breakfast'], plan)
    expect(request.meals).toEqual(['breakfast'])
    expect(request.planned).toEqual([{ meal: 'lunch', name: 'Khichdi', uses: ['rice'] }])
    expect(request.avoid).toEqual(['Poha'])
    expect(request.leftovers).toEqual([{ item: 'rice', quantity: '1 bowl' }, { item: 'dal', quantity: '' }])
    expect(JSON.stringify(request)).not.toContain('Someone')
  })

  it("keeps today's plan only", () => {
    const storage = new MemoryStorage() as unknown as Storage
    saveAiPlan(storage, newAiPlan('2026-12-02', leftovers, [dish('lunch', 'Khichdi')]))
    expect(loadAiPlan(storage, '2026-12-03')).toBeNull()
    expect(loadAiPlan(storage, '2026-12-02')?.dishes.lunch?.[0].name).toBe('Khichdi')
  })

  it('forgets a plan saved in the old one-dish-per-meal shape', () => {
    const storage = new MemoryStorage() as unknown as Storage
    const old = { ...newAiPlan('2026-12-03', leftovers, []), dishes: { lunch: dish('lunch', 'Khichdi') } }
    storage.setItem('aaj-kya-banega:ai-plan', JSON.stringify(old))
    expect(loadAiPlan(storage, '2026-12-03')).toBeNull()
  })
})
