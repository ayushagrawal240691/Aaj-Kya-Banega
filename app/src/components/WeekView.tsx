import { isoDate } from '../engine/dates'
import { MEALS } from '../engine/types'
import type { Dish } from '../engine/types'
import type { MealLogEntry } from '../engine/variety'

interface Props {
  history: MealLogEntry[]
  dishes: Dish[]
  today: Date
}

/** The last 7 days: what was cooked for each meal. */
export function WeekView({ history, dishes, today }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - i))
  const dishName = (id: string) => dishes.find((d) => d.id === id)?.name ?? id
  const cookedThisWeek = history.filter((h) => days.some((d) => isoDate(d) === h.date)).length

  return (
    <section className="panel week">
      <h2>📅 This week</h2>
      {cookedThisWeek === 0 ? (
        <p className="empty">Nothing yet. Tap “🍳 Cook this” on a dish and it shows up here.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">🌅 Breakfast</th>
              <th scope="col">☀️ Lunch</th>
              <th scope="col">🌙 Dinner</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day, i) => {
              const date = isoDate(day)
              return (
                <tr key={date} className={i === 0 ? 'today' : ''}>
                  <th scope="row">
                    {i === 0
                      ? 'Today'
                      : i === 1
                        ? 'Yesterday'
                        : day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </th>
                  {MEALS.map((meal) => {
                    const entry = history.find((h) => h.date === date && h.meal === meal)
                    return <td key={meal}>{entry ? dishName(entry.dishId) : <span className="none">–</span>}</td>
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
