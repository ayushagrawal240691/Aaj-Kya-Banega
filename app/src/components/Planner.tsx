import type { ReactNode } from 'react'
import { DishCard } from './DishCard'
import { LeftoverUsage } from './LeftoverUsage'
import { LeftoversPanel } from './LeftoversPanel'
import { WeekView } from './WeekView'
import { dishes } from '../data'
import { MEALS } from '../engine/types'
import type { Family, Leftover, Meal } from '../engine/types'
import { leftoverUsage, planDay } from '../engine/variety'
import { ITEM_KINDS } from '../leftoverItems'
import type { MealLogEntry } from '../engine/variety'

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
  /** Choose a dish for one of today's meals, or (with null) undo it */
  onChooseMeal: (meal: Meal, dishId: string | null) => void
  today: Date
  /** Shown in place of the family panel, e.g. an Edit button or the family editor */
  familyPanel?: ReactNode
}

/** The main planning screen: family, leftovers, the day's suggestions and the week. Where the data comes from is up to the parent. */
export function Planner({ family, leftovers, onLeftoversChange, history, onChooseMeal, today, familyPanel }: Props) {
  const plan = planDay(family, dishes, leftovers, today, history, { itemKinds: ITEM_KINDS })

  return (
    <>
      {familyPanel ?? <FamilyPanel family={family} />}

      <LeftoversPanel leftovers={leftovers} onChange={onLeftoversChange} dishes={dishes} today={today} />

      {leftovers.length > 0 && <LeftoverUsage usage={leftoverUsage(plan, leftovers, today)} />}

      {MEALS.map((meal) => (
        <section key={meal} className="meal">
          <h2>{MEAL_LABELS[meal]}</h2>
          {plan[meal].length === 0 ? (
            <p className="empty">No dish suits enough of the family. Time to add more dishes!</p>
          ) : (
            <div className="cards">
              {plan[meal].map((s, i) => (
                <DishCard
                  key={s.dish.id}
                  suggestion={s}
                  rank={i + 1}
                  familySize={family.members.length}
                  onChoose={(dishId) => onChooseMeal(meal, dishId)}
                />
              ))}
            </div>
          )}
        </section>
      ))}

      <WeekView history={history} dishes={dishes} today={today} />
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
          <li key={m.id} className={`chip ${m.priority === 'high' ? 'priority' : ''}`}>
            <span className="chip-emoji">{m.emoji}</span> {m.name}
            {m.priority === 'high' && <span title="Their needs come first"> ⭐</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
