import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AccountBar } from './components/AccountBar'
import { FamilyEditor } from './components/FamilyEditor'
import { JoinFamily } from './components/JoinFamily'
import { FamilyPanel, Planner } from './components/Planner'
import { SignInCard } from './components/SignInCard'
import {
  errorText, fetchHistory, fetchLeftovers, loadMyHousehold, saveLeftoverChanges, saveMealChoice, updateFamily,
} from './cloud/households'
import type { Household } from './cloud/households'
import { supabase } from './cloud/supabase'
import { useSession } from './cloud/useSession'
import { dishes, family as localFamily } from './data'
import { isoDate } from './engine/dates'
import type { Leftover, Meal } from './engine/types'
import type { MealLogEntry } from './engine/variety'
import { chooseMeal, HISTORY_DAYS, loadHistory, recentOnly, saveHistory } from './history'
import { dateInDays, loadLeftovers, saveLeftovers } from './leftovers'
import './App.css'

/** Not signed in: the family from data/ (the made-up one online); leftovers and meals saved in this browser. */
function LocalPlanner({ today }: { today: Date }) {
  const [leftovers, setLeftovers] = useState(() => loadLeftovers(localStorage))
  const [history, setHistory] = useState(() => recentOnly(loadHistory(localStorage), today))
  useEffect(() => saveLeftovers(localStorage, leftovers), [leftovers])
  useEffect(() => saveHistory(localStorage, history), [history])

  return (
    <Planner
      family={localFamily}
      leftovers={leftovers}
      onLeftoversChange={setLeftovers}
      history={history}
      onChooseMeal={(meal, dishId) => setHistory(chooseMeal(history, isoDate(today), meal, dishId))}
      today={today}
    />
  )
}

/** Signed in: your family and its shared leftovers, from the database. */
function CloudPlanner({ session, today }: { session: Session; today: Date }) {
  // undefined = still loading, null = not in a family yet
  const [household, setHousehold] = useState<Household | null | undefined>(undefined)
  const [leftovers, setLeftovers] = useState<Leftover[]>([])
  const [history, setHistory] = useState<MealLogEntry[]>([])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const userId = session.user.id

  const loadHousehold = useCallback(() => {
    loadMyHousehold(userId)
      .then(setHousehold)
      .catch((e) => setError(errorText(e)))
  }, [userId])

  useEffect(loadHousehold, [loadHousehold])

  const refresh = useCallback(() => {
    if (!household) return
    fetchLeftovers(household.id)
      .then(setLeftovers)
      .catch((e) => setError(errorText(e)))
    fetchHistory(household.id, dateInDays(today, 1 - HISTORY_DAYS))
      .then(setHistory)
      .catch((e) => setError(`Meal history: ${errorText(e)}`))
  }, [household, today])

  // Load leftovers and meals, and again whenever you come back to the app, to pick up what others changed.
  useEffect(() => {
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  function changeLeftovers(next: Leftover[]) {
    if (!household) return
    const before = leftovers
    setLeftovers(next) // show the change straight away...
    saveLeftoverChanges(household.id, before, next).catch((e) => {
      setError(`Couldn't save: ${errorText(e)}`) // ...and put it back if saving failed
      refresh()
    })
  }

  function chooseTodaysMeal(meal: Meal, dishId: string | null) {
    if (!household) return
    const date = isoDate(today)
    setHistory(chooseMeal(history, date, meal, dishId))
    saveMealChoice(household.id, date, meal, dishId).catch((e) => {
      setError(`Couldn't save: ${errorText(e)}`)
      refresh()
    })
  }

  return (
    <>
      <AccountBar session={session} household={household ?? null} onFamilyUpdated={loadHousehold} />
      {error && <p className="error panel">{error}</p>}
      {household === undefined && !error && <p className="empty">Loading your family…</p>}
      {household === null && <JoinFamily onDone={loadHousehold} />}
      {household && (
        <Planner
          family={household.family}
          leftovers={leftovers}
          onLeftoversChange={changeLeftovers}
          history={history}
          onChooseMeal={chooseTodaysMeal}
          today={today}
          familyPanel={
            editing ? (
              <FamilyEditor
                family={household.family}
                dishes={dishes}
                onCancel={() => setEditing(false)}
                onSave={async (family) => {
                  await updateFamily(household.id, family)
                  setHousehold({ ...household, family })
                  setEditing(false)
                }}
              />
            ) : (
              <FamilyPanel
                family={household.family}
                action={
                  household.role === 'owner' ? (
                    <button type="button" className="link" onClick={() => setEditing(true)}>
                      ✏️ Edit family
                    </button>
                  ) : (
                    <small className="hint">Only the family's owner can edit it</small>
                  )
                }
              />
            )
          }
        />
      )}
    </>
  )
}

function App() {
  // Read the date once, when the screen first appears.
  const [today] = useState(() => new Date())
  const { session, loading } = useSession()

  return (
    <main className="app">
      <header className="hero">
        <h1>Aaj Kya Banega? 🍳</h1>
        <p className="date">
          {today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </header>

      {!supabase ? (
        <LocalPlanner today={today} />
      ) : loading ? (
        <p className="empty">Loading…</p>
      ) : session ? (
        <CloudPlanner session={session} today={today} />
      ) : (
        <>
          <SignInCard />
          <LocalPlanner today={today} />
        </>
      )}

      <footer className="footer">Suggestions use the rules in docs/DATA_MODEL.md</footer>
    </main>
  )
}

export default App
