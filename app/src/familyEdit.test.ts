import { describe, expect, it } from 'vitest'
import { cleanFamily, makeId, newMember, parseList, setLimit, validateFamily } from './familyEdit'
import type { Family } from './engine/types'

const family = (members = [newMember([], 'Papa')]): Family => ({
  family: 'Test family',
  common: { hardLimits: {} },
  members,
})

describe('parseList', () => {
  it('splits on commas and new lines, tidies and removes repeats', () => {
    expect(parseList(' Milk, peanuts ,\nMILK,, mutton ')).toEqual(['milk', 'peanuts', 'mutton'])
    expect(parseList('')).toEqual([])
  })
})

describe('makeId and newMember', () => {
  it('makes short, unique ids from names', () => {
    expect(makeId('Dadi Ji', [])).toBe('dadi-ji')
    expect(makeId('Dadi Ji', ['dadi-ji', 'dadi-ji-2'])).toBe('dadi-ji-3')
    expect(makeId('👶', [])).toBe('member')
  })

  it('creates a member with no rules', () => {
    const m = newMember([newMember([], 'Papa')], 'Papa')
    expect(m).toMatchObject({ id: 'papa-2', name: 'Papa', diet: 'non-veg', priority: 'normal', avoid: [] })
  })
})

describe('setLimit', () => {
  it('sets and removes limits without changing the original', () => {
    const limits = { oil: 'low' as const }
    expect(setLimit(limits, 'spice', 'mild')).toEqual({ oil: 'low', spice: 'mild' })
    expect(setLimit(limits, 'oil', null)).toEqual({})
    expect(limits).toEqual({ oil: 'low' })
  })
})

describe('cleanFamily', () => {
  it('trims names and drops empty swaps, tips and day rules', () => {
    const m = {
      ...newMember([], 'Ayush'),
      name: '  Ayush ',
      emoji: ' ',
      swaps: { ' Milk ': 'lactose-free milk', curd: '  ' },
      cookingTips: ['Less oil', '  '],
      dayRules: [{ days: ['tue' as const], avoid: [] }, { days: ['tue' as const], avoid: ['eggs'] }],
    }
    expect(cleanFamily(family([m])).members[0]).toMatchObject({
      name: 'Ayush',
      emoji: '🙂',
      swaps: { milk: 'lactose-free milk' },
      cookingTips: ['Less oil'],
      dayRules: [{ days: ['tue'], avoid: ['eggs'] }],
    })
  })
})

describe('validateFamily', () => {
  it('accepts a good family', () => {
    expect(validateFamily(family())).toEqual([])
  })

  it('explains what needs fixing', () => {
    expect(validateFamily({ ...family([]), family: ' ' })).toEqual([
      'Give the family a name.',
      'Add at least one family member.',
    ])
    expect(validateFamily(family([newMember([], 'Papa'), { ...newMember([], 'x'), name: ' papa ' }]))).toEqual([
      'Two members are called "papa". Give them different names.',
    ])
    expect(validateFamily(family([{ ...newMember([]), name: '' }]))).toEqual(['Every member needs a name.'])
  })
})
