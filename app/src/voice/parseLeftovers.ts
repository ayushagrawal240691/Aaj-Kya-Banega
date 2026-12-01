// Turns a sentence like "2 bowls of chawal, half katori daal and 5 rotis, use the rice today"
// into a list of leftovers. Works for English, Hinglish and Hindi (Devanagari).
// No AI or internet needed: it looks for known words. See parseLeftovers.test.ts for examples.

export interface HeardLeftover {
  item: string
  quantity: string
  /** 0 = today, 1 = tomorrow, ... */
  useByDays: number
  /** True if at least one dish knows how to use this item */
  known: boolean
}

/** Different ways people say each leftover. The first name is the one the dishes use. */
export const SYNONYMS: Record<string, string[]> = {
  rice: ['rice', 'chawal', 'chaawal', 'chaval', 'chawel', 'bhaat', 'चावल', 'भात'],
  dal: ['dal', 'daal', 'dhal', 'lentils', 'दाल'],
  'boiled potatoes': [
    'boiled potatoes', 'boiled potato', 'potatoes', 'potato', 'aloo', 'alu', 'उबले आलू', 'आलू',
  ],
  roti: [
    'rotis', 'roti', 'chapatis', 'chapati', 'chapattis', 'chapatti', 'phulkas', 'phulka',
    'रोटियां', 'रोटियाँ', 'रोटी',
  ],
}

const NUMBERS: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  ek: '1', do: '2', teen: '3', char: '4', chaar: '4', paanch: '5', panch: '5', chhe: '6', saat: '7', aath: '8',
  nau: '9', das: '10',
  एक: '1', दो: '2', तीन: '3', चार: '4', पांच: '5', पाँच: '5', छह: '6', सात: '7', आठ: '8', नौ: '9', दस: '10',
}

const AMOUNTS: Record<string, string> = {
  half: 'half', aadha: 'half', aadhi: 'half', adha: 'half', adhi: 'half', आधा: 'half', आधी: 'half',
  some: 'some', little: 'a little', thoda: 'a little', thodi: 'a little', thora: 'a little',
  थोड़ा: 'a little', थोड़ी: 'a little', थोडा: 'a little', थोडी: 'a little',
}

const UNITS = new Set([
  'bowl', 'bowls', 'katori', 'katoris', 'cup', 'cups', 'plate', 'plates', 'piece', 'pieces', 'packet',
  'packets', 'glass', 'glasses', 'box', 'boxes', 'container', 'containers', 'kg', 'grams', 'handful',
  'कटोरी', 'कटोरियां', 'प्लेट', 'कप',
])

// Filler words that are never the name of a leftover.
const FILLER = new Set([
  'a', 'an', 'the', 'of', 'is', 'are', 'was', 'were', 'there', 's', 've', 're', 'we', 'i', 'have', 'has',
  'got', 'left', 'leftover', 'leftovers', 'over', 'from', 'yesterday', 'last', 'night', 'in', 'fridge',
  'also', 'bit', 'about', 'around', 'use', 'used', 'finish', 'eat', 'them', 'it', 'this', 'that', 'these',
  'by', 'before', 'should', 'be', 'need', 'needs', 'to', 'up', 'some', 'little', 'more', 'still',
  'kal', 'ka', 'ki', 'ke', 'hai', 'hain', 'tha', 'thi', 'bacha', 'bachi', 'bache', 'hua', 'hui', 'hue',
  'sa', 'si', 'se', 'me', 'mein', 'raat', 'ko', 'wala', 'wali', 'bhi',
  'है', 'हैं', 'था', 'थी', 'बचा', 'बची', 'बचे', 'हुआ', 'हुई', 'हुए', 'कल', 'का', 'की', 'के', 'में', 'फ्रिज',
  'सा', 'सी', 'भी', 'रात', 'को',
])

const NUMBER_PATTERN = `\\d+|${Object.keys(NUMBERS).join('|')}`

// "Use by" phrases, checked in this order. Each match is removed so its number isn't read as an amount.
const USE_BY: [RegExp, (m: RegExpMatchArray) => number][] = [
  [new RegExp(` (?:in |within )?(${NUMBER_PATTERN}) days? `), (m) => Number(NUMBERS[m[1]] ?? m[1])],
  [/ (?:day after tomorrow|parso|parson|परसों) /, () => 2],
  [/ tomorrow /, () => 1],
  [/ (?:today|tonight|aaj|आज) /, () => 0],
]

// Longest names first, so "boiled potatoes" wins over "potatoes".
const ALL_NAMES = Object.entries(SYNONYMS)
  .flatMap(([item, names]) => names.map((name) => ({ item, name })))
  .sort((a, b) => b.name.length - a.name.length)

/** Splits a sentence into parts, one per leftover (roughly): at commas, "and", "aur", "और"... */
function splitParts(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[,.;!?\n]| and | aur | और | then | also | plus /)
    .map((part) => ` ${part.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `)
    .filter((part) => part.trim() !== '')
}

interface Part {
  items: string[]
  quantity: string
  useByDays?: number
}

function readPart(part: string): Part {
  let rest = part
  let useByDays: number | undefined

  for (const [pattern, days] of USE_BY) {
    const match = rest.match(pattern)
    if (match) {
      useByDays = days(match)
      rest = rest.replace(pattern, ' ')
      break
    }
  }

  const items: string[] = []
  for (const { item, name } of ALL_NAMES) {
    if (rest.includes(` ${name} `)) {
      if (!items.includes(item)) items.push(item)
      rest = rest.replaceAll(` ${name} `, ' ')
    }
  }

  // Amount: a number or "half"/"thoda", maybe followed by a unit ("2 bowls", "half a katori").
  const words = rest.trim().split(' ').filter(Boolean)
  const used = new Set<number>()
  let quantity = ''
  const amountAt = words.findIndex((w) => /^\d+$/.test(w) || w in NUMBERS || w in AMOUNTS)
  if (amountAt >= 0) {
    const amount = NUMBERS[words[amountAt]] ?? AMOUNTS[words[amountAt]] ?? words[amountAt]
    used.add(amountAt)
    let unitAt = amountAt + 1
    if (words[unitAt] === 'a' || words[unitAt] === 'an') unitAt++
    if (UNITS.has(words[unitAt])) {
      quantity = `${amount} ${words[unitAt]}`
      used.add(unitAt)
    } else {
      quantity = amount
    }
  } else {
    const unitAt = words.findIndex((w, i) => UNITS.has(w) && (words[i - 1] === 'a' || words[i - 1] === 'an'))
    if (unitAt >= 0) {
      quantity = `1 ${words[unitAt]}`
      used.add(unitAt)
    }
  }

  // Something we don't have a name for, like "paneer" or "mix veg": keep it if it's short.
  if (items.length === 0) {
    const unknown = words.filter((w, i) => !used.has(i) && !FILLER.has(w) && !UNITS.has(w))
    if (unknown.length >= 1 && unknown.length <= 3) items.push(unknown.join(' '))
  }

  return { items, quantity, useByDays }
}

/**
 * Reads leftovers out of a sentence. `knownItems` are the leftovers our dishes can use.
 * Items mentioned twice are merged. A "use by" said on its own ("finish them today") applies
 * to the items before it that didn't have one. Without a "use by", it's tomorrow.
 */
export function parseLeftovers(text: string, knownItems: string[]): HeardLeftover[] {
  const found = new Map<string, { quantity: string; useByDays?: number }>()

  for (const part of splitParts(text)) {
    const { items, quantity, useByDays } = readPart(part)

    if (items.length === 0 && useByDays !== undefined) {
      for (const entry of found.values()) entry.useByDays ??= useByDays
      continue
    }

    for (const item of items) {
      const entry = found.get(item) ?? { quantity: '' }
      if (items.length === 1 && quantity) entry.quantity = quantity
      if (useByDays !== undefined) entry.useByDays = useByDays
      found.set(item, entry)
    }
  }

  return [...found].map(([item, { quantity, useByDays }]) => ({
    item,
    quantity,
    useByDays: useByDays ?? 1,
    known: knownItems.includes(item),
  }))
}
