import type { Leftover, Meal } from '../engine/types'
import { emojiFor } from '../leftoverItems'

const MEAL_NAMES: Record<Meal, string> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner' }

/** One leftover and the planned dishes that use it up (the top pick of a meal first). */
export interface UsageRow {
  leftover: Leftover
  usedBy: { meal: Meal; name: string; top: boolean }[]
}

interface Props {
  rows: UsageRow[]
  /** Shown for a leftover no dish uses */
  unusedText?: string
}

/** "Your leftovers today": which planned dish uses up each leftover. */
export function LeftoverUsage({ rows, unusedText = 'No dish your family can eat uses this yet' }: Props) {
  return (
    <section className="panel usage">
      <h2>♻️ Your leftovers today</h2>
      <ul>
        {rows.map(({ leftover, usedBy }) => {
          // Prefer the top pick of a meal; otherwise the first dish that uses it.
          const best = usedBy.find((u) => u.top) ?? usedBy[0]
          const others = usedBy.filter((u) => u !== best)
          return (
            <li key={leftover.item} className={best ? 'used' : 'unused'}>
              <span className="usage-item">
                {emojiFor(leftover.item)} <strong>{leftover.item}</strong>
                {leftover.quantity && <small> ({leftover.quantity})</small>}
              </span>
              <span className="usage-dish">
                {best ? `→ ${best.name} for ${MEAL_NAMES[best.meal]}` : `→ ${unusedText}`}
                {others.length > 0 && (
                  <small>
                    {' '}
                    · also {others.slice(0, 2).map((u) => `${u.name} (${MEAL_NAMES[u.meal]})`).join(', ')}
                    {others.length > 2 && ` and ${others.length - 2} more`}
                  </small>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
