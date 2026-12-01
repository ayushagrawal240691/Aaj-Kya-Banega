import type { Suggestion } from '../engine/suggest'
import type { Member } from '../engine/types'

interface Props {
  suggestion: Suggestion
  rank: number
  familySize: number
}

/** One suggested dish: who it suits, which leftovers it uses, and tips. */
export function DishCard({ suggestion, rank, familySize }: Props) {
  const { dish, suits, notFor, leftoversUsed, tips } = suggestion
  const everyone = suits.length === familySize

  return (
    <article className={`dish-card ${rank === 1 ? 'top-pick' : ''}`}>
      {rank === 1 && <span className="badge">⭐ Top pick</span>}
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
        <p className="leftovers-used">♻️ Uses up {leftoversUsed.map((l) => l.item).join(', ')}</p>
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
    </article>
  )
}
