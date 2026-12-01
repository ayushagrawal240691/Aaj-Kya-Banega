import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AccountBar } from './components/AccountBar'
import { JoinFamily } from './components/JoinFamily'
import { Planner } from './components/Planner'
import { SignInCard } from './components/SignInCard'
import { errorText, fetchLeftovers, loadMyHousehold, saveLeftoverChanges } from './cloud/households'
import type { Household } from './cloud/households'
import { supabase } from './cloud/supabase'
import { useSession } from './cloud/useSession'
import { family as localFamily } from './data'
import { loadLeftovers, saveLeftovers } from './leftovers'
import type { Leftover } from './engine/types'
import './App.css'

/** Not signed in: the family from data/ (the made-up one online) and leftovers saved in this browser. */
function LocalPlanner({ today }: { today: Date }) {
  const [leftovers, setLeftovers] = useState(() => loadLeftovers(localStorage))
  useEffect(() => saveLeftovers(localStorage, leftovers), [leftovers])
  return <Planner family={localFamily} leftovers={leftovers} onLeftoversChange={setLeftovers} today={today} />
}

/** Signed in: your family and its shared leftovers, from the database. */
function CloudPlanner({ session, today }: { session: Session; today: Date }) {
  // undefined = still loading, null = not in a family yet
  const [household, setHousehold] = useState<Household | null | undefined>(undefined)
  const [leftovers, setLeftovers] = useState<Leftover[]>([])
  const [error, setError] = useState<string | null>(null)
  const userId = session.user.id

  const loadHousehold = useCallback(() => {
    loadMyHousehold(userId)
      .then(setHousehold)
      .catch((e) => setError(errorText(e)))
  }, [userId])

  useEffect(loadHousehold, [loadHousehold])

  const refreshLeftovers = useCallback(() => {
    if (!household) return
    fetchLeftovers(household.id)
      .then(setLeftovers)
      .catch((e) => setError(errorText(e)))
  }, [household])

  // Load leftovers, and again whenever you come back to the app, to pick up what others added.
  useEffect(() => {
    refreshLeftovers()
    const onVisible = () => document.visibilityState === 'visible' && refreshLeftovers()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refreshLeftovers])

  function changeLeftovers(next: Leftover[]) {
    if (!household) return
    const before = leftovers
    setLeftovers(next) // show the change straight away...
    saveLeftoverChanges(household.id, before, next).catch((e) => {
      setError(`Couldn't save: ${errorText(e)}`) // ...and put it back if saving failed
      refreshLeftovers()
    })
  }

  return (
    <>
      <AccountBar session={session} household={household ?? null} onFamilyUpdated={loadHousehold} />
      {error && <p className="error panel">{error}</p>}
      {household === undefined && !error && <p className="empty">Loading your family…</p>}
      {household === null && <JoinFamily onDone={loadHousehold} />}
      {household && (
        <Planner family={household.family} leftovers={leftovers} onLeftoversChange={changeLeftovers} today={today} />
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
