import { useState } from 'react'
import { signInWithGoogle } from '../cloud/supabase'
import { errorText } from '../cloud/households'

/** Shown when nobody is signed in: sign in to see your own family. */
export function SignInCard() {
  const [error, setError] = useState<string | null>(null)

  return (
    <section className="panel account">
      <h2>🔐 See your own family</h2>
      <p>Sign in to plan for your real family. Their details stay private to the people you invite.</p>
      <button type="button" className="google" onClick={() => signInWithGoogle().catch((e) => setError(errorText(e)))}>
        <span className="google-g">G</span> Sign in with Google
      </button>
      {error && <p className="error">{error}</p>}
      <p className="hint">Not signed in? Below is a demo with a made-up family.</p>
    </section>
  )
}
