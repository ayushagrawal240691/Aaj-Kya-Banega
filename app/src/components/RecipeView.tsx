import { useEffect, useRef } from 'react'
import type { RecipeCard } from '../recipeCard'
import { emojiFor } from '../leftoverItems'
import { videoLink } from '../recipes'

interface Props {
  card: RecipeCard
  onClose: () => void
}

/** Full-screen recipe for one dish: what you need, the steps, and your family's cooking tips. */
export function RecipeView({ card, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)

  // Start at the top, focus the Back button, close on Escape, and stop the page behind from scrolling.
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return (
    <div className="recipe-overlay" role="dialog" aria-modal="true" aria-labelledby="recipe-title">
      <article className="recipe">
        <button ref={closeRef} type="button" className="link back" onClick={onClose}>
          ← Back to suggestions
        </button>
        <h2 id="recipe-title">🍳 {card.name}</h2>
        <p className="meta">
          ⏱️ {card.minutes} min{card.serves && ` · 🍽️ Serves ${card.serves}`}
          {card.ai && ' · ✨ Recipe by AI'}
        </p>

        {card.why && <p className="recipe-why">{card.why}</p>}

        {card.leftovers.length > 0 && (
          <p className="recipe-leftovers">
            ♻️ Use up your leftover {card.leftovers.map((item) => `${emojiFor(item)} ${item}`).join(', ')}
          </p>
        )}

        {card.family.length > 0 && (
          <section className="recipe-family">
            <h3>👨‍👩‍👧‍👦 For your family</h3>
            <ul>
              {card.family.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        {card.steps.length > 0 ? (
          <>
            <section>
              <h3>🧺 You'll need</h3>
              <ul className="recipe-ingredients">
                {card.ingredients.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section>
              <h3>👩‍🍳 How to make it</h3>
              <ol className="recipe-steps">
                {card.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
          </>
        ) : (
          <p className="empty">We don't have this recipe written down yet. Try the video below.</p>
        )}

        {card.ai && <p className="hint">AI-written recipe: check it makes sense before you cook.</p>}

        <a className="video" href={videoLink(card.name)} target="_blank" rel="noreferrer">
          ▶️ Watch how to make it on YouTube
        </a>
      </article>
    </div>
  )
}
