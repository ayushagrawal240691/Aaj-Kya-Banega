import { describe, expect, it } from 'vitest'
import { parseLeftovers } from './parseLeftovers'

const KNOWN = ['boiled potatoes', 'dal', 'rice', 'roti']
const parse = (text: string) => parseLeftovers(text, KNOWN)

describe('parseLeftovers', () => {
  it('reads items and amounts in English', () => {
    expect(parse('2 bowls of rice and half a bowl of dal')).toEqual([
      { item: 'rice', quantity: '2 bowls', useByDays: 1, known: true },
      { item: 'dal', quantity: 'half bowl', useByDays: 1, known: true },
    ])
  })

  it('understands Hinglish names and a "use by" for one item', () => {
    expect(parse("There's some leftover chawal and 5 rotis from last night, use the rice today")).toEqual([
      { item: 'rice', quantity: 'some', useByDays: 0, known: true },
      { item: 'roti', quantity: '5', useByDays: 1, known: true },
    ])
  })

  it('understands romanised Hindi', () => {
    expect(parse('aadha katori daal aur teen roti bachi hai')).toEqual([
      { item: 'dal', quantity: 'half katori', useByDays: 1, known: true },
      { item: 'roti', quantity: '3', useByDays: 1, known: true },
    ])
  })

  it('understands Hindi in Devanagari', () => {
    expect(parse('थोड़ा चावल और दो रोटी बची है')).toEqual([
      { item: 'rice', quantity: 'a little', useByDays: 1, known: true },
      { item: 'roti', quantity: '2', useByDays: 1, known: true },
    ])
  })

  it('maps different names to the one the dishes use', () => {
    expect(parse('aloo, chapati').map((l) => l.item)).toEqual(['boiled potatoes', 'roti'])
    expect(parse('4 boiled potatoes')[0]).toMatchObject({ item: 'boiled potatoes', quantity: '4' })
  })

  it('keeps items it has no name for, marked as unknown', () => {
    expect(parse('a bowl of paneer')).toEqual([{ item: 'paneer', quantity: '1 bowl', useByDays: 1, known: false }])
  })

  it('applies a "use by" said on its own to the items before it', () => {
    expect(parse('rice and dal, finish them today').map((l) => l.useByDays)).toEqual([0, 0])
  })

  it('reads different ways of saying when to use it', () => {
    expect(parse('dal day after tomorrow')[0].useByDays).toBe(2)
    expect(parse('rice parso')[0].useByDays).toBe(2)
    expect(parse('roti in 3 days')[0]).toMatchObject({ quantity: '', useByDays: 3 })
    expect(parse('aaj ka chawal')[0].useByDays).toBe(0)
  })

  it('merges an item said twice', () => {
    expect(parse('rice, 2 bowls of chawal')).toEqual([
      { item: 'rice', quantity: '2 bowls', useByDays: 1, known: true },
    ])
  })

  it('returns nothing for empty or filler-only text', () => {
    expect(parse('')).toEqual([])
    expect(parse('there is some left in the fridge')).toEqual([])
  })
})
