import { useEffect, useRef } from 'react'
import type { PlannedSuggestion } from '../engine/variety'
import { emojiFor } from '../leftoverItems'
import { recipeFor, videoLink } from '../recipes'

interface Props {
  suggestion: PlannedSuggestion
  onClose: () => void
}

/** Full-screen recipe for one dish: what you need, the steps, and your family's cooking tips. */
export function RecipeView({ suggestion, onClose }: Props) {
  const { dish, tips, notFor, leftoversUsed } = suggestion
  const recipe = recipeFor(dish.id)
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
        <h2 id="recipe-title">🍳 {dish.name}</h2>
        <p className="meta">
          ⏱️ {dish.minutes} min{recipe && ` · 🍽️ Serves ${recipe.serves}`}
        </p>

        {leftoversUsed.length > 0 && (
          <p className="recipe-leftovers">
            ♻️ Use up your leftover{' '}
            {leftoversUsed.map((l) => `${emojiFor(l.item)} ${l.item}`).join(', ')}
          </p>
        )}

        {(tips.length > 0 || notFor.length > 0) && (
          <section className="recipe-family">
            <h3>👨‍👩‍👧‍👦 For your family</h3>
            <ul>
              {tips.map((tip) => (
                <li key={tip}>💡 {tip}</li>
              ))}
              {notFor.map(({ member, reasons }) => (
                <li key={member.id}>
                  🚫 Not for {member.name}: {reasons.join(', ').toLowerCase()}
                </li>
              ))}
            </ul>
          </section>
        )}

        {recipe ? (
          <>
            <section>
              <h3>🧺 You'll need</h3>
              <ul className="recipe-ingredients">
                {recipe.ingredients.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section>
              <h3>👩‍🍳 How to make it</h3>
              <ol className="recipe-steps">
                {recipe.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </section>
          </>
        ) : (
          <p className="empty">We don't have this recipe written down yet. Try the video below.</p>
        )}

        <a className="video" href={videoLink(dish.name)} target="_blank" rel="noreferrer">
          ▶️ Watch how to make it on YouTube
        </a>
      </article>
    </div>
  )
}
