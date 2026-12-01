// Helpers for editing the family in the app. No screen code here, so they're easy to test.

import type { Family, Level, Limits, Member, Scale } from './engine/types'

/** "Milk, Peanuts,  mutton" → ['milk', 'peanuts', 'mutton']: trimmed, lower case, no repeats. */
export function parseList(text: string): string[] {
  const items = text.split(/[,\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean)
  return [...new Set(items)]
}

/** A short id from a name, different from the ones taken: "Dadi Ji" → "dadi-ji", then "dadi-ji-2". */
export function makeId(name: string, taken: string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member'
  let id = base
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`
  return id
}

/** A new member with no rules yet. */
export function newMember(existing: Member[], name = 'New member'): Member {
  return {
    id: makeId(name, existing.map((m) => m.id)),
    name,
    emoji: '🙂',
    diet: 'non-veg',
    priority: 'normal',
    avoid: [],
    dislikes: [],
    favourites: [],
    hardLimits: {},
    softLimits: {},
    swaps: {},
    cookingTips: [],
    dayRules: [],
    notes: '',
  }
}

/** Sets a limit, or removes it when `level` is null. */
export function setLimit<S extends Scale>(limits: Limits, scale: S, level: Level<S> | null): Limits {
  const next: Limits = { ...limits }
  if (level === null) delete next[scale]
  else (next as Record<Scale, string>)[scale] = level
  return next
}

/** Tidies a family before saving: trimmed names and empty swaps, tips and day rules dropped. */
export function cleanFamily(family: Family): Family {
  return {
    ...family,
    family: family.family.trim(),
    members: family.members.map((m) => ({
      ...m,
      name: m.name.trim(),
      emoji: m.emoji.trim() || '🙂',
      swaps: Object.fromEntries(
        Object.entries(m.swaps)
          .map(([from, to]) => [from.trim().toLowerCase(), to.trim()])
          .filter(([from, to]) => from && to),
      ),
      cookingTips: m.cookingTips.map((t) => t.trim()).filter(Boolean),
      dayRules: m.dayRules.filter((r) => r.days.length > 0 && r.avoid.length > 0),
      notes: m.notes.trim(),
    })),
  }
}

/** Problems that stop the family being saved. An empty list means it's fine. */
export function validateFamily(family: Family): string[] {
  const problems: string[] = []
  if (!family.family.trim()) problems.push('Give the family a name.')
  if (family.members.length === 0) problems.push('Add at least one family member.')
  if (family.members.some((m) => !m.name.trim())) problems.push('Every member needs a name.')
  const names = family.members.map((m) => m.name.trim().toLowerCase()).filter(Boolean)
  const repeated = names.find((n, i) => names.indexOf(n) !== i)
  if (repeated) problems.push(`Two members are called "${repeated}". Give them different names.`)
  return problems
}
