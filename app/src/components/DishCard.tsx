import type { Member, Meal } from '../engine/types'
import type { PlannedSuggestion } from '../engine/variety'
import { emojiFor } from '../leftoverItems'

interface Props {
  suggestion: PlannedSuggestion
  rank: number
  familySize: number
  /** Heart or un-heart the dish (hearted dishes stay when you ask for more options) */
  onToggleKeep: () => void
  /** Open the recipe */
  onCook: () => void
}

const MEAL_NAMES: Record<Meal, string> = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner' }

function lastCookedText(daysAgo: number): string {
  return daysAgo === 1 ? '🔁 Had it yesterday' : `🔁 Had it ${daysAgo} days ago`
}

/** One suggested dish: who it suits, which leftovers it uses, tips, a heart, and "Cook this" (opens the recipe). */
export function DishCard({ suggestion, rank, familySize, onToggleKeep, onCook }: Props) {
  const { dish, suits, notFor, leftoversUsed, tips, kept, lastCookedDaysAgo, alsoToday, forLeftover } = suggestion
  const everyone = suits.length === familySize

  return (
    <article className={`dish-card ${kept ? 'kept' : rank === 1 ? 'top-pick' : forLeftover ? 'for-leftover' : ''}`}>
      <button
        type="button"
        className={`heart ${kept ? 'on' : ''}`}
        aria-pressed={kept}
        aria-label={kept ? `Un-heart ${dish.name}` : `Heart ${dish.name} to keep it`}
        title={kept ? 'Kept: stays when you ask for more options' : 'Keep this one when you ask for more options'}
        onClick={onToggleKeep}
      >
        {kept ? '❤️' : '🤍'}
      </button>
      {kept ? (
        <span className="badge kept-badge">❤️ Kept</span>
      ) : rank === 1 ? (
        <span className="badge">⭐ Top pick</span>
      ) : (
        forLeftover && (
          <span className="badge leftover-badge">
            ♻️ Uses your {emojiFor(forLeftover)} {forLeftover}
          </span>
        )
      )}
      <h3>{dish.name}</h3>
      <p className="meta">⏱️ {dish.minutes} min</p>

      <p className={`suits ${everyone ? 'everyone' : ''}`}>
        {everyone ? '🎉 Suits everyone' : `Suits ${suits.length} of ${familySize}`}
      </p>
      <div className="avatars" aria-label="Suits">
        {suits.map((m: Member) => (
          <span key={m.id} className="avatar" title={m.name}>
            {m.emoji}
          </span>
        ))}
      </div>

      {leftoversUsed.length > 0 && (
        <div className="leftovers-used">
          <span>♻️ Uses up your leftovers:</span>
          <ul>
            {leftoversUsed.map((l) => (
              <li key={l.item}>
                {emojiFor(l.item)} {l.item}
                {l.quantity && <small> ({l.quantity})</small>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(lastCookedDaysAgo || alsoToday) && (
        <p className="variety">
          {lastCookedDaysAgo && lastCookedText(lastCookedDaysAgo)}
          {lastCookedDaysAgo && alsoToday && ' · '}
          {alsoToday && `🍽️ Already today's ${MEAL_NAMES[alsoToday]}`}
        </p>
      )}

      {tips.length > 0 && (
        <ul className="tips">
          {tips.map((tip) => (
            <li key={tip}>💡 {tip}</li>
          ))}
        </ul>
      )}

      {notFor.length > 0 && (
        <ul className="not-for">
          {notFor.map(({ member, reasons }) => (
            <li key={member.id}>
              🚫 Not for {member.name}: {reasons.join(', ').toLowerCase()}
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="cook" onClick={onCook}>
        🍳 Cook this
      </button>
    </article>
  )
}
