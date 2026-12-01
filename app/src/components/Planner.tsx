import { DishCard } from './DishCard'
import { LeftoversPanel } from './LeftoversPanel'
import { dishes } from '../data'
import { suggest } from '../engine/suggest'
import { MEALS } from '../engine/types'
import type { Family, Leftover, Meal } from '../engine/types'

const MEAL_LABELS: Record<Meal, string> = {
  breakfast: '🌅 Breakfast',
  lunch: '☀️ Lunch',
  dinner: '🌙 Dinner',
}

interface Props {
  family: Family
  leftovers: Leftover[]
  onLeftoversChange: (leftovers: Leftover[]) => void
  today: Date
}

/** The main planning screen: family, leftovers and the day's suggestions. Where the data comes from is up to the parent. */
export function Planner({ family, leftovers, onLeftoversChange, today }: Props) {
  return (
    <>
      <section className="panel">
        <h2>👨‍👩‍👧‍👦 {family.family}</h2>
        <ul className="chips">
          {family.members.map((m) => (
            <li key={m.id} className={`chip ${m.priority === 'high' ? 'priority' : ''}`}>
              <span className="chip-emoji">{m.emoji}</span> {m.name}
              {m.priority === 'high' && <span title="Their needs come first"> ⭐</span>}
            </li>
          ))}
        </ul>
      </section>

      <LeftoversPanel leftovers={leftovers} onChange={onLeftoversChange} dishes={dishes} today={today} />

      {MEALS.map((meal) => {
        const suggestions = suggest(meal, family, dishes, leftovers, today)
        return (
          <section key={meal} className="meal">
            <h2>{MEAL_LABELS[meal]}</h2>
            {suggestions.length === 0 ? (
              <p className="empty">No dish suits enough of the family. Time to add more dishes!</p>
            ) : (
              <div className="cards">
                {suggestions.map((s, i) => (
                  <DishCard key={s.dish.id} suggestion={s} rank={i + 1} familySize={family.members.length} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </>
  )
}
