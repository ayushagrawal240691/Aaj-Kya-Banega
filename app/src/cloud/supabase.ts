// The connection to our Supabase project (sign-in + database).
// If the two settings aren't there (e.g. in tests), `supabase` is null and the app
// works on its own: sample family, leftovers saved in the browser.

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

/** Sends you to Google to sign in, then back to this page. */
export async function signInWithGoogle() {
  if (!supabase) return
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
  })
  if (error) throw error
}

export async function signOut() {
  await supabase?.auth.signOut()
}
