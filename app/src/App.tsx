import { useState } from 'react'
import { DishCard } from './components/DishCard'
import { dishes, family, leftovers } from './data'
import { suggest } from './engine/suggest'
import { MEALS } from './engine/types'
import type { Leftover, Meal } from './engine/types'
import './App.css'

const MEAL_LABELS: Record<Meal, string> = {
  breakfast: '🌅 Breakfast',
  lunch: '☀️ Lunch',
  dinner: '🌙 Dinner',
}

const LEFTOVER_EMOJI: Record<string, string> = {
  rice: '🍚',
  dal: '🥣',
  'boiled potatoes': '🥔',
  roti: '🫓',
}

function leftoverDateLabel(leftover: Leftover, today: Date): string {
  const [y, m, d] = leftover.useBy.split('-').map(Number)
  const useBy = new Date(y, m - 1, d)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((useBy.getTime() - start.getTime()) / 86_400_000)
  if (days < 0) return 'past its date'
  if (days === 0) return 'use today'
  if (days === 1) return 'use by tomorrow'
  return `use by ${useBy.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}

function App() {
  // Read the date once, when the screen first appears.
  const [today] = useState(() => new Date())

  return (
    <main className="app">
      <header className="hero">
        <h1>Aaj Kya Banega? 🍳</h1>
        <p className="date">
          {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </header>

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

      <section className="panel">
        <h2>🥡 Leftovers to use up</h2>
        <ul className="chips">
          {leftovers.map((l) => (
            <li key={l.item} className="chip leftover">
              <span className="chip-emoji">{LEFTOVER_EMOJI[l.item] ?? '🥡'}</span> {l.item} · {l.quantity}
              <small> · {leftoverDateLabel(l, today)}</small>
            </li>
          ))}
        </ul>
      </section>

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

      <footer className="footer">Suggestions use the rules in docs/DATA_MODEL.md</footer>
    </main>
  )
}

export default App
