// The suggestion engine: given a family, dishes and leftovers, which dishes should we cook?
// The rules are explained in docs/DATA_MODEL.md ("How they fit together").

import { daysBetween } from './dates'
import { DAYS, DIETS, SCALES } from './types'
import type { Dish, Family, Leftover, LeftoverKind, Limits, Meal, Member, Scale } from './types'

/** One suggested dish, with everything the screen needs to explain it. */
export interface Suggestion {
  dish: Dish
  score: number
  /** Members the dish suits */
  suits: Member[]
  /** Members it doesn't suit, and why */
  notFor: { member: Member; reasons: string[] }[]
  /** Leftovers this dish uses up */
  leftoversUsed: Leftover[]
  /** Swaps and cooking tips to show on the card */
  tips: string[]
  /** True if the dish was ruled out (see step 2 of the rules) */
  dropped: boolean
}

// Starting values for scoring. Tune these as we learn what works for the family.
export const POINTS = {
  suitedMember: 1,
  highPriorityWeight: 3,
  perLevelOverSoftLimit: -0.5,
  perDislike: -0.5,
  favourite: 1,
  perLeftoverUsed: 2,
  leftoverUseSoon: 1,
}

const TOO_MUCH: Record<Scale, string> = {
  spice: 'Too spicy',
  texture: 'Too hard to chew',
  oil: 'Too oily',
  lactose: 'Too much lactose',
  fermentation: 'Too fermented',
  cholesterol: 'Too much cholesterol',
  gutLoad: 'Too heavy on the gut',
}

const DAY_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

function rank(scale: Scale, level: string): number {
  return (SCALES[scale] as readonly string[]).indexOf(level)
}

/** Scales where the dish goes over the limits, and by how many levels. */
export function overLimits(dish: Dish, limits: Limits): { scale: Scale; by: number }[] {
  return (Object.keys(limits) as Scale[]).flatMap((scale) => {
    const by = rank(scale, dish[scale]) - rank(scale, limits[scale] as string)
    return by > 0 ? [{ scale, by }] : []
  })
}

/** A person can eat a dish if its diet is the same as theirs or stricter. */
export function dietAllows(memberDiet: Member['diet'], dishDiet: Dish['diet']): boolean {
  return DIETS.indexOf(dishDiet) <= DIETS.indexOf(memberDiet)
}

/** Leftover item → its type (from data/leftover-items.json). */
export type ItemKinds = Record<string, LeftoverKind>

/** Can this dish use up this leftover? Yes if it names it, or takes any leftover of its type. */
export function dishUsesLeftover(dish: Dish, item: string, itemKinds: ItemKinds = {}): boolean {
  const kind = itemKinds[item]
  return dish.usesLeftovers.includes(item) || (kind !== undefined && (dish.usesLeftoverKinds ?? []).includes(kind))
}

/** Checks one member against one dish (step 1 of the rules). */
function checkMember(dish: Dish, member: Member, family: Family, date: Date) {
  const reasons: string[] = []
  const tips: string[] = []

  if (!dietAllows(member.diet, dish.diet)) reasons.push(`Not ${member.diet}`)

  for (const ingredient of member.avoid) {
    if (!dish.ingredients.includes(ingredient)) continue
    const swap = member.swaps[ingredient]
    if (swap) tips.push(`${member.name}: use ${swap} instead of ${ingredient}`)
    else reasons.push(`Has ${ingredient}`)
  }

  const limits = [...overLimits(dish, family.common.hardLimits), ...overLimits(dish, member.hardLimits)]
  for (const scale of new Set(limits.map((l) => l.scale))) reasons.push(TOO_MUCH[scale])

  const day = DAYS[date.getDay()]
  for (const rule of member.dayRules.filter((r) => r.days.includes(day))) {
    for (const ingredient of rule.avoid.filter((i) => dish.ingredients.includes(i))) {
      reasons.push(`No ${ingredient} on ${DAY_NAMES[date.getDay()]}`)
    }
  }

  return { suited: reasons.length === 0, reasons, tips }
}

/** Scores one dish for the family on a given date. */
export function scoreDish(
  dish: Dish,
  family: Family,
  leftovers: Leftover[],
  date: Date,
  itemKinds: ItemKinds = {},
): Suggestion {
  const suits: Member[] = []
  const notFor: Suggestion['notFor'] = []
  const tips: string[] = []
  let score = 0

  for (const member of family.members) {
    const check = checkMember(dish, member, family, date)
    if (!check.suited) {
      notFor.push({ member, reasons: check.reasons })
      continue
    }
    suits.push(member)
    tips.push(...check.tips, ...member.cookingTips.map((tip) => `${member.name}: ${tip}`))

    const weight = member.priority === 'high' ? POINTS.highPriorityWeight : 1
    const levelsOver = overLimits(dish, member.softLimits).reduce((sum, l) => sum + l.by, 0)
    const dislikes = member.dislikes.filter((i) => dish.ingredients.includes(i)).length

    score += POINTS.suitedMember * weight
    score += POINTS.perLevelOverSoftLimit * levelsOver * weight
    score += POINTS.perDislike * dislikes
    if (member.favourites.includes(dish.id)) score += POINTS.favourite
  }

  // Step 2: rule the dish out if it doesn't suit a high-priority member or most of the family.
  const missesHighPriority = notFor.some((n) => n.member.priority === 'high')
  const dropped = missesHighPriority || suits.length * 2 < family.members.length

  // Leftovers: points for using them up, more if they need using soon. Expired ones don't count.
  const leftoversUsed = leftovers.filter(
    (l) => dishUsesLeftover(dish, l.item, itemKinds) && daysBetween(date, l.useBy) >= 0,
  )
  for (const leftover of leftoversUsed) {
    score += POINTS.perLeftoverUsed
    if (daysBetween(date, leftover.useBy) <= 1) score += POINTS.leftoverUseSoon
  }

  return { dish, score, suits, notFor, leftoversUsed, tips, dropped }
}

/** The best dishes for one meal, highest score first. Dropped dishes are left out. */
export function suggest(
  meal: Meal,
  family: Family,
  dishes: Dish[],
  leftovers: Leftover[],
  date: Date,
  top = 3,
  itemKinds: ItemKinds = {},
): Suggestion[] {
  return dishes
    .filter((dish) => dish.meals.includes(meal))
    .map((dish) => scoreDish(dish, family, leftovers, date, itemKinds))
    .filter((s) => !s.dropped)
    .sort((a, b) => b.score - a.score || a.dish.minutes - b.dish.minutes)
    .slice(0, top)
}
