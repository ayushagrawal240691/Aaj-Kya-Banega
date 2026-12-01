import { useEffect, useState } from 'react'
import { DishCard } from './components/DishCard'
import { LeftoversPanel } from './components/LeftoversPanel'
import { dishes, family } from './data'
import { loadLeftovers, saveLeftovers } from './leftovers'
import { suggest } from './engine/suggest'
import { MEALS } from './engine/types'
import type { Meal } from './engine/types'
import './App.css'

const MEAL_LABELS: Record<Meal, string> = {
  breakfast: '🌅 Breakfast',
  lunch: '☀️ Lunch',
  dinner: '🌙 Dinner',
}

function App() {
  // Read the date once, when the screen first appears.
  const [today] = useState(() => new Date())
  // Leftovers are saved in this browser, so they're still there next time you open the app.
  const [leftovers, setLeftovers] = useState(() => loadLeftovers(localStorage))
  useEffect(() => saveLeftovers(localStorage, leftovers), [leftovers])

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

      <LeftoversPanel leftovers={leftovers} onChange={setLeftovers} dishes={dishes} today={today} />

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
