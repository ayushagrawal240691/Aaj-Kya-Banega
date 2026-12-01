import type { Meal } from '../engine/types'
import type { leftoverUsage } from '../engine/variety'
import { emojiFor } from '../leftoverItems'

const MEAL_NAMES: Record<Meal, string> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner' }

interface Props {
  usage: ReturnType<typeof leftoverUsage>
}

/** "Your leftovers today": which suggested dish uses up each leftover. */
export function LeftoverUsage({ usage }: Props) {
  return (
    <section className="panel usage">
      <h2>♻️ Your leftovers today</h2>
      <ul>
        {usage.map(({ leftover, expired, usedBy }) => {
          // Prefer the top pick of a meal; otherwise the first dish that uses it.
          const best = usedBy.find((u) => u.top) ?? usedBy[0]
          const others = usedBy.filter((u) => u !== best)
          return (
            <li key={leftover.item} className={expired ? 'expired' : best ? 'used' : 'unused'}>
              <span className="usage-item">
                {emojiFor(leftover.item)} <strong>{leftover.item}</strong>
                {leftover.quantity && <small> ({leftover.quantity})</small>}
              </span>
              <span className="usage-dish">
                {expired
                  ? 'Past its use-by date, so it isn’t suggested'
                  : best
                    ? `→ ${best.dish.name} for ${MEAL_NAMES[best.meal]}`
                    : '→ No dish your family can eat uses this yet'}
                {!expired && others.length > 0 && (
                  <small>
                    {' '}
                    · also {others.slice(0, 2).map((u) => `${u.dish.name} (${MEAL_NAMES[u.meal]})`).join(', ')}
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
