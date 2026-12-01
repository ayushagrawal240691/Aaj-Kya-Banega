import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

/** Who is signed in (null if nobody), kept up to date as people sign in and out. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabase !== null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      // After Google sends you back, tidy the sign-in code out of the address bar.
      const address = new URL(window.location.href)
      if (address.searchParams.has('code')) {
        address.searchParams.delete('code')
        window.history.replaceState(null, '', address)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return { session, loading }
}
