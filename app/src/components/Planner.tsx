import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { DishCard } from './DishCard'
import { LeftoverUsage } from './LeftoverUsage'
import { LeftoversPanel } from './LeftoversPanel'
import { RecipeView } from './RecipeView'
import { dishes } from '../data'
import { isoDate } from '../engine/dates'
import { MEALS } from '../engine/types'
import type { Family, Leftover, Meal } from '../engine/types'
import { leftoverUsage, planOnePerMeal } from '../engine/variety'
import { ITEM_KINDS } from '../leftoverItems'
import type { MealLogEntry, PlannedSuggestion } from '../engine/variety'
import { loadPicks, moreOptions, savePicks, toggleKeep } from '../picks'

const MEAL_LABELS: Record<Meal, string> = {
  breakfast: '🌅 Breakfast',
  lunch: '☀️ Lunch',
  dinner: '🌙 Dinner',
}

interface Props {
  family: Family
  leftovers: Leftover[]
  onLeftoversChange: (leftovers: Leftover[]) => void
  /** Meals chosen recently */
  history: MealLogEntry[]
  today: Date
  /** Show "Photo of leftovers" (AI) */
  photoReading?: boolean
  /** Shown in place of the family panel, e.g. an Edit button or the family editor */
  familyPanel?: ReactNode
}

/** The main planning screen: family, leftovers and the day's suggestions. Where the data comes from is up to the parent. */
export function Planner({ family, leftovers, onLeftoversChange, history, today, familyPanel, photoReading }: Props) {
  // Hearts and "More options" swaps are kept in this browser for today.
  const [picks, setPicks] = useState(() => loadPicks(localStorage, isoDate(today)))
  useEffect(() => savePicks(localStorage, picks), [picks])

  // Every leftover in the list is for today, whenever it was added.
  const todays = leftovers.map((l) => ({ ...l, useBy: isoDate(today) }))
  const plan = planOnePerMeal(family, dishes, todays, today, history, {
    itemKinds: ITEM_KINDS,
    keep: picks.keep,
    skip: picks.skip,
  })

  // The recipe being shown. Opening it adds a step to the browser history, so the phone's
  // Back button closes the recipe instead of leaving the app.
  const [recipe, setRecipe] = useState<PlannedSuggestion | null>(null)
  useEffect(() => {
    const onBack = () => setRecipe(null)
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])
  function openRecipe(s: PlannedSuggestion) {
    window.history.pushState({ recipe: s.dish.id }, '')
    setRecipe(s)
  }
  const closeRecipe = useCallback(() => window.history.back(), [])

  return (
    <>
      {familyPanel ?? <FamilyPanel family={family} />}

      <LeftoversPanel
        leftovers={leftovers}
        onChange={onLeftoversChange}
        dishes={dishes}
        today={today}
        photoReading={photoReading}
      />

      {leftovers.length > 0 && <LeftoverUsage usage={leftoverUsage(plan, todays, today)} />}

      {MEALS.map((meal) => (
        <section key={meal} className="meal">
          <h2>{MEAL_LABELS[meal]}</h2>
          {plan[meal].length === 0 ? (
            <p className="empty">No dish suits enough of the family. Time to add more dishes!</p>
          ) : (
            <>
              <div className="cards">
                {plan[meal].map((s, i) => (
                  <DishCard
                    key={s.dish.id}
                    suggestion={s}
                    rank={i + 1}
                    familySize={family.members.length}
                    onToggleKeep={() => setPicks((p) => toggleKeep(p, meal, s.dish.id))}
                    onCook={() => openRecipe(s)}
                  />
                ))}
              </div>
              <div className="more-row">
                <button
                  type="button"
                  className="more"
                  onClick={() => setPicks((p) => moreOptions(p, meal, plan[meal].map((s) => s.dish.id)))}
                >
                  🔄 More options
                </button>
                <small className="hint">Tap 🤍 to keep a dish, and More options shows another</small>
              </div>
            </>
          )}
        </section>
      ))}

      {recipe && <RecipeView suggestion={recipe} onClose={closeRecipe} />}
    </>
  )
}

/** The family's members as chips. `action` goes next to the heading (e.g. an Edit button). */
export function FamilyPanel({ family, action }: { family: Family; action?: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>👨‍👩‍👧‍👦 {family.family}</h2>
        {action}
      </div>
      <ul className="chips">
        {family.members.map((m) => (
          <li key={m.id} className="chip">
            <span className="chip-emoji">{m.emoji}</span> {m.name}
          </li>
        ))}
      </ul>
    </section>
  )
}
