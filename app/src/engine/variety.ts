// Planning the whole day: variety, and making sure every leftover gets used.
// - Dishes cooked in the last week score lower (yesterday the most).
// - A dish that's already today's pick for one meal goes below the other options for the other meals.
// - The dish you chose to cook for a meal ("Cook this") is shown first for that meal.
// - A leftover already used by another meal's top pick counts for less, so leftovers spread across the day.
// - Every leftover is used by at least one suggestion: if none of the top dishes uses it, the best
//   dish that does is added to that meal.
// - Dishes you hearted (keep) stay in the list; dishes you've already seen and asked to swap
//   (skip, from "More options") go to the back, so fresh ones show up first.

import { daysBetween, isoDate } from './dates'
import { scoreDish } from './suggest'
import type { ItemKinds, Suggestion } from './suggest'
import { MEALS } from './types'
import type { Dish, Family, Leftover, Meal } from './types'

/** One meal that was cooked: which dish, which meal, which day (YYYY-MM-DD). */
export interface MealLogEntry {
  date: string
  meal: Meal
  dishId: string
}

// Starting values, like POINTS in suggest.ts. Tune as we learn.
export const VARIETY = {
  /** Points off for a dish cooked yesterday; less for each day further back */
  recentlyCooked: -2,
  /** How far back to look, in days */
  lookBackDays: 7,
  /** Points off for each leftover that another meal today already uses up */
  leftoverUsedElsewhere: -1.5,
}

export interface PlannedSuggestion extends Suggestion {
  /** You chose to cook this for this meal today */
  chosen: boolean
  /** Days since it was last cooked (1 = yesterday), if within the last week */
  lastCookedDaysAgo?: number
  /** The other meal today this dish is already picked for */
  alsoToday?: Meal
  /** Added so that this leftover gets used (no top dish used it) */
  forLeftover?: string
  /** You hearted it, so it stays when you ask for more options */
  kept: boolean
}

export interface PlanOptions {
  /** How many dishes to suggest per meal (before extras added for leftovers) */
  top?: number
  /** Leftover item → its type, so dishes that take "any vegetable" can use beans */
  itemKinds?: ItemKinds
  /** Per meal: hearted dish ids, always shown */
  keep?: Partial<Record<Meal, string[]>>
  /** Per meal: dish ids already seen and swapped out, shown only when nothing fresh is left */
  skip?: Partial<Record<Meal, string[]>>
}

/** Suggestions for breakfast, lunch and dinner on `date`, taking recent meals and leftovers into account. */
export function planDay(
  family: Family,
  dishes: Dish[],
  leftovers: Leftover[],
  date: Date,
  history: MealLogEntry[],
  { top = 3, itemKinds = {}, keep = {}, skip = {} }: PlanOptions = {},
): Record<Meal, PlannedSuggestion[]> {
  const today = isoDate(date)
  const chosenToday = new Map(history.filter((h) => h.date === today).map((h) => [h.meal, h.dishId]))
  // Dish id → the meal it's already picked for today (chosen, or the top suggestion)
  const pickedToday = new Map([...chosenToday].map(([meal, dishId]) => [dishId, meal]))
  // Leftover item → the meal whose pick uses it up
  const leftoverClaimedBy = new Map<string, Meal>()

  function withVariety(s: Suggestion, meal: Meal): PlannedSuggestion {
    let score = s.score
    let lastCookedDaysAgo: number | undefined

    for (const entry of history.filter((h) => h.dishId === s.dish.id)) {
      const daysAgo = -daysBetween(date, entry.date)
      if (daysAgo < 1 || daysAgo >= VARIETY.lookBackDays) continue
      score += (VARIETY.recentlyCooked * (VARIETY.lookBackDays - daysAgo)) / (VARIETY.lookBackDays - 1)
      lastCookedDaysAgo = Math.min(lastCookedDaysAgo ?? daysAgo, daysAgo)
    }

    for (const leftover of s.leftoversUsed) {
      const claimedBy = leftoverClaimedBy.get(leftover.item)
      if (claimedBy && claimedBy !== meal) score += VARIETY.leftoverUsedElsewhere
    }

    const chosen = chosenToday.get(meal) === s.dish.id
    const otherMeal = pickedToday.get(s.dish.id)
    const alsoToday = !chosen && otherMeal && otherMeal !== meal ? otherMeal : undefined

    const kept = keep[meal]?.includes(s.dish.id) ?? false

    return { ...s, score, chosen, lastCookedDaysAgo, alsoToday, kept }
  }

  function claim(s: PlannedSuggestion | undefined, meal: Meal) {
    if (!s) return
    if (!pickedToday.has(s.dish.id)) pickedToday.set(s.dish.id, meal)
    for (const leftover of s.leftoversUsed) {
      if (!leftoverClaimedBy.has(leftover.item)) leftoverClaimedBy.set(leftover.item, meal)
    }
  }

  const scored = Object.fromEntries(
    MEALS.map((meal) => [
      meal,
      dishes
        .filter((d) => d.meals.includes(meal))
        .map((d) => scoreDish(d, family, leftovers, date, itemKinds))
        .filter((s) => !s.dropped),
    ]),
  ) as Record<Meal, Suggestion[]>

  // Dishes chosen with "Cook this" use up their leftovers before anything else is planned.
  for (const meal of MEALS) {
    const chosen = scored[meal].find((s) => s.dish.id === chosenToday.get(meal))
    if (chosen) claim(withVariety(chosen, meal), meal)
  }

  const skipped = (meal: Meal, s: PlannedSuggestion) => !s.kept && (skip[meal]?.includes(s.dish.id) ?? false)

  const ranked = {} as Record<Meal, PlannedSuggestion[]>
  for (const meal of MEALS) {
    ranked[meal] = scored[meal]
      .map((s) => withVariety(s, meal))
      // Your choice first, then hearted dishes; already-seen dishes and dishes already picked for
      // another meal today last; then by score, then quickest.
      .sort(
        (a, b) =>
          Number(b.chosen) - Number(a.chosen) ||
          Number(b.kept) - Number(a.kept) ||
          Number(skipped(meal, a)) - Number(skipped(meal, b)) ||
          Number(Boolean(a.alsoToday)) - Number(Boolean(b.alsoToday)) ||
          b.score - a.score ||
          a.dish.minutes - b.dish.minutes,
      )
    claim(ranked[meal][0], meal)
  }

  // Hearted dishes are always shown, even if there are more of them than `top`.
  const plan = Object.fromEntries(
    MEALS.map((meal) => [meal, ranked[meal].slice(0, Math.max(top, ranked[meal].filter((s) => s.kept).length))]),
  ) as Record<
    Meal,
    PlannedSuggestion[]
  >

  // Make sure every leftover is used by at least one suggestion.
  const usable = leftovers.filter((l) => daysBetween(date, l.useBy) >= 0)
  for (const leftover of usable) {
    const covered = MEALS.some((meal) => plan[meal].some((s) => s.leftoversUsed.some((l) => l.item === leftover.item)))
    if (covered) continue
    const best = MEALS.flatMap((meal) =>
      ranked[meal]
        .filter((s) => !plan[meal].includes(s) && s.leftoversUsed.some((l) => l.item === leftover.item))
        .map((s) => ({ meal, s })),
    ).sort((a, b) => Number(skipped(a.meal, a.s)) - Number(skipped(b.meal, b.s)) || b.s.score - a.s.score)[0]
    if (best) plan[best.meal].push({ ...best.s, forLeftover: leftover.item })
  }

  return plan
}

/** For each leftover: the suggestions that use it up (empty if no dish the family can eat uses it). */
export function leftoverUsage(
  plan: Record<Meal, PlannedSuggestion[]>,
  leftovers: Leftover[],
  date: Date,
): { leftover: Leftover; expired: boolean; usedBy: { meal: Meal; dish: Dish; top: boolean }[] }[] {
  return leftovers.map((leftover) => ({
    leftover,
    expired: daysBetween(date, leftover.useBy) < 0,
    usedBy: MEALS.flatMap((meal) =>
      plan[meal]
        .filter((s) => s.leftoversUsed.some((l) => l.item === leftover.item))
        .map((s) => ({ meal, dish: s.dish, top: s === plan[meal][0] })),
    ),
  }))
}

/**
 * One fresh dish per meal (plus any hearted ones), chosen together so that, between them, they
 * use up as many leftovers as possible. Then the best total score, and different dishes per meal.
 * If three dishes can't use every leftover, a dish is added for each leftover still left over
 * (marked forLeftover), as long as some dish the family can eat uses it.
 */
export function planOnePerMeal(
  family: Family,
  dishes: Dish[],
  leftovers: Leftover[],
  date: Date,
  history: MealLogEntry[],
  options: Omit<PlanOptions, 'top'> = {},
): Record<Meal, PlannedSuggestion[]> {
  const ranked = planDay(family, dishes, leftovers, date, history, { ...options, top: Number.MAX_SAFE_INTEGER })
  const skipped = (meal: Meal, s: PlannedSuggestion) => !s.kept && (options.skip?.[meal]?.includes(s.dish.id) ?? false)
  const usable = leftovers.filter((l) => daysBetween(date, l.useBy) >= 0).map((l) => l.item)
  const uses = (s: PlannedSuggestion) => s.leftoversUsed.map((l) => l.item)

  const kept = Object.fromEntries(MEALS.map((meal) => [meal, ranked[meal].filter((s) => s.kept)])) as Record<
    Meal,
    PlannedSuggestion[]
  >
  // Choices per meal: dishes not seen yet (or, once all have been seen, any). The top few by score,
  // plus every dish that uses a leftover, so the best mix can't be missed.
  const choices = Object.fromEntries(
    MEALS.map((meal) => {
      const fresh = ranked[meal].filter((s) => !s.kept && !skipped(meal, s))
      const pool = fresh.length > 0 ? fresh : ranked[meal].filter((s) => !s.kept)
      const picked = pool.filter((s, i) => i < 5 || uses(s).length > 0)
      return [meal, picked.length > 0 ? picked : [undefined]]
    }),
  ) as Record<Meal, (PlannedSuggestion | undefined)[]>

  let best: { day: (PlannedSuggestion | undefined)[]; covered: number; repeats: number; score: number } | null = null
  for (const b of choices.breakfast) {
    for (const l of choices.lunch) {
      for (const d of choices.dinner) {
        const day = [b, l, d]
        const all = [...day, ...MEALS.flatMap((m) => kept[m])].filter((s): s is PlannedSuggestion => Boolean(s))
        const covered = new Set(all.flatMap(uses).filter((item) => usable.includes(item))).size
        const ids = day.filter(Boolean).map((s) => s!.dish.id)
        const repeats = ids.length - new Set(ids).size
        const score = day.reduce((sum, s) => sum + (s?.score ?? 0), 0)
        if (
          !best ||
          covered > best.covered ||
          (covered === best.covered && (repeats < best.repeats || (repeats === best.repeats && score > best.score)))
        ) {
          best = { day, covered, repeats, score }
        }
      }
    }
  }

  const plan = Object.fromEntries(
    MEALS.map((meal, i) => [meal, [...kept[meal], ...(best?.day[i] ? [best.day[i]!] : [])]]),
  ) as Record<Meal, PlannedSuggestion[]>

  // Leftovers that three dishes couldn't cover: add the best dish that uses each one.
  for (const item of usable) {
    if (MEALS.some((meal) => plan[meal].some((s) => uses(s).includes(item)))) continue
    const extra = MEALS.flatMap((meal) =>
      ranked[meal].filter((s) => !plan[meal].includes(s) && uses(s).includes(item)).map((s) => ({ meal, s })),
    ).sort((a, b) => Number(skipped(a.meal, a.s)) - Number(skipped(b.meal, b.s)) || b.s.score - a.s.score)[0]
    if (extra) plan[extra.meal].push({ ...extra.s, forLeftover: item })
  }

  return plan
}
