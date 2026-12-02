import { describe, expect, it } from 'vitest'
import { toHeard } from './readPhoto'

describe('toHeard', () => {
  it('uses our names for leftovers, and marks unknown or unsure ones', () => {
    const heard = toHeard(
      {
        items: [
          { item: 'chawal', quantity: '1 bowl', sure: true },
          { item: 'dal', quantity: 'half katori', sure: false },
          { item: 'gulab jamun', quantity: '3', sure: true },
        ],
        hiddenContainers: 0,
      },
      ['rice', 'dal'],
    )
    expect(heard).toEqual([
      { item: 'rice', quantity: '1 bowl', useByDays: 1, known: true, unsure: false },
      { item: 'dal', quantity: 'half katori', useByDays: 1, known: true, unsure: true },
      { item: 'gulab jamun', quantity: '3', useByDays: 1, known: false, unsure: false },
    ])
  })

  it('lists each leftover once, even if the AI names it twice', () => {
    const heard = toHeard(
      {
        items: [
          { item: 'rice', quantity: '1 bowl', sure: true },
          { item: 'chawal', quantity: '1 plate', sure: true },
        ],
        hiddenContainers: 0,
      },
      ['rice'],
    )
    expect(heard.map((h) => h.item)).toEqual(['rice'])
  })
})
