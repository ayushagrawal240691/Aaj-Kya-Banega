import { describe, expect, it } from 'vitest'
import { diffLeftovers, errorText, fromRow, toRow } from './households'
import type { Leftover } from '../engine/types'

const rice: Leftover = { item: 'rice', quantity: '2 bowls', useBy: '2026-12-02' }
const dal: Leftover = { item: 'dal', quantity: '', useBy: '2026-12-02' }

describe('diffLeftovers', () => {
  it('finds new, changed and removed leftovers', () => {
    const lessRice = { ...rice, quantity: '1 bowl' }
    expect(diffLeftovers([rice, dal], [lessRice])).toEqual({ saved: [lessRice], removed: ['dal'] })
  })

  it('finds nothing when nothing changed', () => {
    expect(diffLeftovers([rice, dal], [dal, rice])).toEqual({ saved: [], removed: [] })
  })

  it('treats everything as new when starting empty, and everything removed on clear', () => {
    expect(diffLeftovers([], [rice])).toEqual({ saved: [rice], removed: [] })
    expect(diffLeftovers([rice, dal], [])).toEqual({ saved: [], removed: ['rice', 'dal'] })
  })
})

describe('database rows', () => {
  it('converts between app leftovers and database rows', () => {
    const row = toRow('family-1', rice)
    expect(row).toEqual({ household_id: 'family-1', item: 'rice', quantity: '2 bowls', use_by: '2026-12-02' })
    expect(fromRow(row)).toEqual(rice)
  })
})

describe('errorText', () => {
  it('uses the error message when there is one', () => {
    expect(errorText(new Error('No family found with that code'))).toBe('No family found with that code')
    expect(errorText({ message: 'Please sign in first' })).toBe('Please sign in first')
    expect(errorText(42)).toBe('Something went wrong. Please try again.')
  })
})
