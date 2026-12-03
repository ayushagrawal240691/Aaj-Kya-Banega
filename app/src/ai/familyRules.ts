// Turns the family's food rules into plain sentences for the AI planner. Names are left out:
// each person is just "Person 1", "Person 2"… Health notes are included, so plans are safe.

import { DAYS } from '../engine/types'
import type { Family, Limits, Member } from '../engine/types'

/** "oil at most low, spice at most mild" */
function limitsText(limits: Limits): string {
  return Object.entries(limits)
    .map(([scale, level]) => `${scale === 'gutLoad' ? 'heaviness on the gut' : scale} at most ${level}`)
    .join(', ')
}

const AGES = { toddler: 'Toddler (needs soft, mild food)', child: 'Child', adult: 'Adult' }

/** One person's rules for today, as one line. */
export function personLine(member: Member, date: Date): string {
  const day = DAYS[date.getDay()]
  const never = [...member.avoid, ...member.dayRules.filter((r) => r.days.includes(day)).flatMap((r) => r.avoid)]
  const swaps = Object.entries(member.swaps).map(([from, to]) => `${from} → ${to}`)
  const parts = [
    AGES[member.ageGroup ?? 'adult'],
    member.priority === 'high' ? 'their needs come first' : '',
    `diet: ${member.diet}`,
    never.length ? `never: ${[...new Set(never)].join(', ')}` : '',
    limitsText(member.hardLimits) && `strict limits: ${limitsText(member.hardLimits)}`,
    limitsText(member.softLimits) && `prefers: ${limitsText(member.softLimits)}`,
    member.dislikes.length ? `dislikes: ${member.dislikes.join(', ')}` : '',
    member.favourites.length ? `likes: ${member.favourites.join(', ')}` : '',
    swaps.length ? `swaps: ${swaps.join(', ')}` : '',
    member.cookingTips.length ? `cooking tips: ${member.cookingTips.join('; ')}` : '',
    member.notes ? `health notes: ${member.notes}` : '',
  ]
  return parts.filter(Boolean).join('. ')
}

/** What the planner needs to know about the family today. */
export function familyRules(family: Family, date: Date): { people: string[]; everyone: string } {
  const common = limitsText(family.common.hardLimits)
  return {
    people: family.members.map((m) => personLine(m, date)),
    everyone: [common && `strict limits: ${common}`, family.common.notes ?? ''].filter(Boolean).join('. '),
  }
}
