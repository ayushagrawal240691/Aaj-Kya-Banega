import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AiDishCard } from './AiDishCard'
import { DishCard } from './DishCard'
import { LeftoverUsage } from './LeftoverUsage'
import type { UsageRow } from './LeftoverUsage'
import { LeftoversPanel } from './LeftoversPanel'
import { RecipeView } from './RecipeView'
import type { AiDish, AiPlan } from '../ai/aiPlan'
import {
  askAiForDishes,
  leftoversKey,
  loadAiPlan,
  newAiPlan,
  planRequest,
  saveAiPlan,
  unusedLeftovers,
  withDishes,
} from '../ai/aiPlan'
import { dishes } from '../data'
import { isoDate } from '../engine/dates'
import { MEALS } from '../engine/types'
import type { Family, Leftover, Meal } from '../engine/types'
import { leftoverUsage, planOnePerMeal } from '../engine/variety'
import { ITEM_KINDS } from '../leftoverItems'
import type { MealLogEntry } from '../engine/variety'
import { recipeCardFor } from '../recipeCard'
import type { RecipeCard } from '../recipeCard'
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
  /** AI is turned on for this family: show "Photo of leftovers" and "Plan my day with AI" */
  aiEnabled?: boolean
  /** Shown in place of the family panel, e.g. an Edit button or the family editor */
  familyPanel?: ReactNode
}

/** A dish the AI planned, as a recipe card. */
function aiRecipeCard(dish: AiDish): RecipeCard {
  return {
    name: dish.name,
    minutes: dish.minutes,
    serves: dish.serves,
    leftovers: dish.usesLeftovers,
    family: [dish.leftoverUse && `♻️ ${dish.leftoverUse}`, dish.familyTip && `💡 ${dish.familyTip}`].filter(Boolean),
    why: dish.why,
    ingredients: dish.ingredients,
    steps: dish.steps,
    ai: true,
  }
}

/** The main planning screen: family, leftovers and the day's suggestions. Where the data comes from is up to the parent. */
export function Planner({ family, leftovers, onLeftoversChange, history, today, familyPanel, aiEnabled }: Props) {
  const date = isoDate(today)
  // Hearts and "More options" swaps are kept in this browser for today.
  const [picks, setPicks] = useState(() => loadPicks(localStorage, date))
  useEffect(() => savePicks(localStorage, picks), [picks])

  // Every leftover in the list is for today, whenever it was added.
  const todays = leftovers.map((l) => ({ ...l, useBy: date }))
  const plan = planOnePerMeal(family, dishes, todays, today, history, {
    itemKinds: ITEM_KINDS,
    keep: picks.keep,
    skip: picks.skip,
  })

  // The AI's plan for today (kept in this browser), and what it's working on.
  const [aiPlan, setAiPlan] = useState<AiPlan | null>(() => loadAiPlan(localStorage, date))
  useEffect(() => saveAiPlan(localStorage, aiPlan), [aiPlan])
  const [aiBusy, setAiBusy] = useState<Meal[]>([])
  const [aiError, setAiError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const cancelRef = useRef<AbortController | null>(null)

  // For AI families the AI plan is the main thing. The app's own "quick ideas" (from its fixed dish
  // list) are a backup: shown when asked for, or by themselves when there's no plan and the AI failed.
  const [quickIdeas, setQuickIdeas] = useState(false)
  const showOwn = !aiEnabled || quickIdeas || (!aiPlan && Boolean(aiError))
  const showingAi = Boolean(aiEnabled && aiPlan && !showOwn)
  useEffect(() => {
    if (aiBusy.length === 0) return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [aiBusy.length])

  const leftoversChanged = Boolean(aiPlan && aiPlan.leftovers !== leftoversKey(leftovers))

  /** Asks the AI to plan `meals` (all three, or one for More options). */
  async function planWithAi(meals: Meal[]) {
    if (aiBusy.length > 0) return
    const fresh = meals.length === MEALS.length
    const cancel = new AbortController()
    cancelRef.current = cancel
    setAiBusy(meals)
    setAiError('')
    setSeconds(0)
    try {
      const request = planRequest(family, today, leftovers, meals, fresh ? null : aiPlan)
      // A fresh plan still avoids today's earlier dishes, so "Plan again" gives new ideas.
      if (fresh && aiPlan) request.avoid = MEALS.flatMap((m) => aiPlan.seen[m])
      const answer = await askAiForDishes(request, cancel.signal)
      setQuickIdeas(false)
      setAiPlan((old) =>
        fresh || !old ? { ...newAiPlan(date, leftovers, answer), seen: mergeSeen(old, answer) } : withDishes(old, answer),
      )
    } catch (e) {
      setAiError(e instanceof Error ? e.message : String(e))
    } finally {
      setAiBusy([])
      cancelRef.current = null
    }
  }

  // The recipe being shown. Opening it adds a step to the browser history, so the phone's
  // Back button closes the recipe instead of leaving the app.
  const [recipe, setRecipe] = useState<RecipeCard | null>(null)
  useEffect(() => {
    const onBack = () => setRecipe(null)
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])
  function openRecipe(card: RecipeCard) {
    window.history.pushState({ recipe: card.name }, '')
    setRecipe(card)
  }
  const closeRecipe = useCallback(() => window.history.back(), [])

  // Which dish uses each leftover: from the AI plan when it's showing, otherwise the app's own.
  const usage: UsageRow[] = showingAi
    ? leftovers.map((leftover) => ({
        leftover,
        usedBy: MEALS.flatMap((meal) =>
          (aiPlan?.dishes[meal] ?? [])
            .filter((dish) => dish.usesLeftovers.includes(leftover.item))
            .map((dish) => ({ meal, name: dish.name, top: true })),
        ),
      }))
    : leftoverUsage(plan, todays, today).map(({ leftover, usedBy }) => ({
        leftover,
        usedBy: usedBy.map((u) => ({ meal: u.meal, name: u.dish.name, top: u.top })),
      }))
  const unused = usage.filter((row) => row.usedBy.length === 0).length

  return (
    <>
      {familyPanel ?? <FamilyPanel family={family} />}

      <LeftoversPanel
        leftovers={leftovers}
        onChange={onLeftoversChange}
        dishes={dishes}
        today={today}
        photoReading={aiEnabled}
      />

      {leftovers.length > 0 && (showingAi || showOwn) && (
        <LeftoverUsage
          rows={usage}
          unusedText={
            showingAi
              ? 'Not in this plan. Tap Plan again'
              : aiEnabled
                ? 'No dish in the app uses this. Try ✨ Plan my day with AI'
                : undefined
          }
        />
      )}

      {aiEnabled && (
        <section className="panel ai-plan">
          {aiBusy.length > 0 ? (
            <p className="ai-status" role="status">
              ✨ {aiBusy.length === MEALS.length ? 'Planning your day' : `Finding ${aiBusy[0] === 'breakfast' ? 'new breakfast options' : `another ${aiBusy[0]}`}`}… {seconds}s{' '}
              <button type="button" className="link" onClick={() => cancelRef.current?.abort()}>
                Cancel
              </button>
            </p>
          ) : (
            <div className="ai-row">
              <button
                type="button"
                className={`ai-button ${aiPlan ? '' : 'big'}`}
                onClick={() => planWithAi([...MEALS])}
              >
                {aiPlan ? '✨ Plan again' : '✨ Plan my day with AI'}
              </button>
              {quickIdeas ? (
                <button type="button" className="link" onClick={() => setQuickIdeas(false)}>
                  {aiPlan ? '← Back to the AI plan' : 'Hide quick ideas'}
                </button>
              ) : (
                !showOwn && (
                  <button type="button" className="link" onClick={() => setQuickIdeas(true)}>
                    {aiPlan ? "See the app's quick ideas" : 'No AI right now? See quick ideas'}
                  </button>
                )
              )}
            </div>
          )}
          {aiBusy.length === 0 && !aiError && (
            <small className="hint">
              {showingAi && leftoversChanged
                ? 'Your leftovers changed since this plan. Tap Plan again.'
                : showingAi && aiPlan && unusedLeftovers(aiPlan, leftovers).length > 0
                  ? `This plan doesn't use: ${unusedLeftovers(aiPlan, leftovers).join(', ')}. Tap Plan again.`
                  : showingAi
                    ? 'Good meals made for your family that, over the day, use up all your leftovers.'
                    : unused > 0
                      ? 'The AI can plan good meals that, over the day, use up all your leftovers.'
                      : 'Breakfast (2 options), lunch and dinner made for your family by AI, with recipes.'}
            </small>
          )}
          {aiError && <p className="error">{aiError}</p>}
          {aiError && showOwn && !quickIdeas && (
            <small className="hint">Meanwhile, here are quick ideas from the app's own dish list.</small>
          )}
        </section>
      )}

      {MEALS.map((meal) => {
        const aiDishes = (showingAi && aiPlan?.dishes[meal]) || []
        if (!showingAi && !showOwn) return null
        if (showingAi) {
          return (
            <section key={meal} className="meal">
              <h2>{MEAL_LABELS[meal]}</h2>
              {aiDishes.length > 1 && <p className="hint">Pick one of these</p>}
              {aiDishes.length > 0 ? (
                <div className="cards">
                  {aiDishes.map((dish, i) => (
                    <AiDishCard
                      key={dish.name}
                      dish={dish}
                      option={aiDishes.length > 1 ? i + 1 : undefined}
                      onCook={() => openRecipe(aiRecipeCard(dish))}
                    />
                  ))}
                </div>
              ) : (
                <p className="empty">Not planned yet.</p>
              )}
              <div className="more-row">
                <button
                  type="button"
                  className="more"
                  disabled={aiBusy.length > 0}
                  onClick={() => planWithAi([meal])}
                >
                  {aiBusy.includes(meal) ? '✨ Thinking…' : '🔄 More options'}
                </button>
                <small className="hint">
                  Asks the AI for {meal === 'breakfast' ? 'different breakfast options' : `a different ${meal}`}
                </small>
              </div>
            </section>
          )
        }
        return (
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
                      onCook={() => openRecipe(recipeCardFor(s))}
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
        )
      })}

      {recipe && <RecipeView card={recipe} onClose={closeRecipe} />}
    </>
  )
}

/** Names seen per meal, from an older plan plus the new dishes. */
function mergeSeen(old: AiPlan | null, dishes: AiDish[]): AiPlan['seen'] {
  const seen = { breakfast: [], lunch: [], dinner: [], ...old?.seen } as AiPlan['seen']
  for (const d of dishes) seen[d.meal] = [...seen[d.meal], d.name].slice(-15)
  return seen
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
