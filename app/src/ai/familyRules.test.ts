import { describe, expect, it } from 'vitest'
import type { Family, Member } from '../engine/types'
import { familyRules, personLine } from './familyRules'

const member = (overrides: Partial<Member> = {}): Member => ({
  id: 'm', name: 'Someone', emoji: '🙂', diet: 'veg', priority: 'normal', avoid: [], dislikes: [], favourites: [],
  hardLimits: {}, softLimits: {}, swaps: {}, cookingTips: [], dayRules: [], notes: '', ...overrides,
})

const tuesday = new Date(2026, 11, 1)

describe('personLine', () => {
  it('leaves out the name and includes rules and health notes', () => {
    const line = personLine(
      member({ name: 'Grandma', avoid: ['onion'], hardLimits: { oil: 'low' }, notes: 'Sensitive gut', ageGroup: 'adult' }),
      tuesday,
    )
    expect(line).not.toContain('Grandma')
    expect(line).toContain('never: onion')
    expect(line).toContain('strict limits: oil at most low')
    expect(line).toContain('health notes: Sensitive gut')
  })

  it("adds today's day rules only on that day", () => {
    const m = member({ dayRules: [{ days: ['tue'], avoid: ['eggs'] }] })
    expect(personLine(m, tuesday)).toContain('never: eggs')
    expect(personLine(m, new Date(2026, 11, 2))).not.toContain('eggs')
  })

  it('says a toddler needs soft food', () => {
    expect(personLine(member({ ageGroup: 'toddler' }), tuesday)).toContain('soft')
  })
})

describe('familyRules', () => {
  it('gives one line per person and the rules for everyone', () => {
    const family: Family = {
      family: 'Test',
      common: { hardLimits: { spice: 'medium' }, notes: 'No deep frying' },
      members: [member(), member({ id: 'b' })],
    }
    const rules = familyRules(family, tuesday)
    expect(rules.people).toHaveLength(2)
    expect(rules.everyone).toBe('strict limits: spice at most medium. No deep frying')
  })
})
