import { describe, expect, it } from 'vitest'
import { freshPicks, loadPicks, moreOptions, PICKS_KEY, savePicks, toggleKeep } from './picks'

const TODAY = '2026-12-02'

function memoryStorage() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe('picks', () => {
  it('hearts and un-hearts a dish for one meal only', () => {
    const hearted = toggleKeep(freshPicks(TODAY), 'lunch', 'khichdi')
    expect(hearted.keep).toEqual({ breakfast: [], lunch: ['khichdi'], dinner: [] })
    expect(toggleKeep(hearted, 'lunch', 'khichdi').keep.lunch).toEqual([])
  })

  it('"More options" swaps out the dishes that are not hearted', () => {
    const picks = toggleKeep(freshPicks(TODAY), 'lunch', 'khichdi')
    const more = moreOptions(picks, 'lunch', ['khichdi', 'curd-rice', 'veg-pulao'])
    expect(more.skip.lunch).toEqual(['curd-rice', 'veg-pulao'])
    expect(moreOptions(more, 'lunch', ['khichdi', 'rajma-chawal']).skip.lunch).toEqual([
      'curd-rice',
      'veg-pulao',
      'rajma-chawal',
    ])
  })

  it('starts over once every dish on screen has been seen before', () => {
    const seen = moreOptions(freshPicks(TODAY), 'dinner', ['a', 'b'])
    expect(moreOptions(seen, 'dinner', ['a', 'b']).skip.dinner).toEqual([])
  })

  it("saves today's picks and forgets them the next day", () => {
    const storage = memoryStorage()
    const picks = moreOptions(toggleKeep(freshPicks(TODAY), 'breakfast', 'poha'), 'breakfast', ['poha', 'idli-sambar'])
    savePicks(storage, picks)
    expect(loadPicks(storage, TODAY)).toEqual(picks)
    expect(loadPicks(storage, '2026-12-03')).toEqual(freshPicks('2026-12-03'))
  })

  it('ignores broken saved data', () => {
    const storage = memoryStorage()
    storage.setItem(PICKS_KEY, '{oops')
    expect(loadPicks(storage, TODAY)).toEqual(freshPicks(TODAY))
    storage.setItem(PICKS_KEY, JSON.stringify({ date: TODAY, keep: { lunch: ['ok', 5] }, skip: 'no' }))
    expect(loadPicks(storage, TODAY).keep.lunch).toEqual(['ok'])
  })
})
