import type { AiDish } from '../ai/aiPlan'
import { emojiFor } from '../leftoverItems'

interface Props {
  dish: AiDish
  /** "Option 1" when a meal has more than one */
  option?: number
  /** Open the recipe */
  onCook: () => void
}

/** A dish the AI planned: why it suits the family, the leftovers it uses, and "Cook this". */
export function AiDishCard({ dish, option, onCook }: Props) {
  return (
    <article className="dish-card ai-dish">
      <span className="badge ai-badge">✨ {option ? `Option ${option}` : 'AI idea'}</span>
      <h3>{dish.name}</h3>
      <p className="meta">⏱️ {dish.minutes} min</p>
      {dish.why && <p className="why">{dish.why}</p>}

      {dish.usesLeftovers.length > 0 && (
        <div className="leftovers-used">
          <span>♻️ Uses up your leftovers:</span>
          <ul>
            {dish.usesLeftovers.map((item) => (
              <li key={item}>
                {emojiFor(item)} {item}
              </li>
            ))}
          </ul>
          {dish.leftoverUse && <p className="leftover-use">{dish.leftoverUse}</p>}
        </div>
      )}

      {dish.familyTip && (
        <ul className="tips">
          <li>💡 {dish.familyTip}</li>
        </ul>
      )}

      <button type="button" className="cook" onClick={onCook}>
        🍳 Cook this
      </button>
    </article>
  )
}
