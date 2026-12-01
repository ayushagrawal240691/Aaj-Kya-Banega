import { useState } from 'react'
import type { FormEvent } from 'react'
import { createHousehold, errorText, joinHousehold } from '../cloud/households'
import { family as localFamily } from '../data'

interface Props {
  /** Called after you've joined or created a family, so the screen can load it */
  onDone: () => void
}

/** Shown when you're signed in but not in a family yet: enter the family code. */
export function JoinFamily({ onDone }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  function join(event: FormEvent) {
    event.preventDefault()
    run(() => joinHousehold(code))
  }

  return (
    <section className="panel account">
      <h2>👋 Join your family</h2>
      <p>Ask the person who set up your family for the family code, and enter it here.</p>
      <form className="join" onSubmit={join}>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Family code, e.g. 7F3A9C21"
          aria-label="Family code"
          autoCapitalize="characters"
          required
        />
        <button type="submit" className="primary" disabled={busy}>
          Join
        </button>
      </form>

      {/* Only on your own computer, during `npm run dev`, when data/private/my-family.json exists. */}
      {__HAS_REAL_FAMILY__ && (
        <div className="owner-setup">
          <p>
            <strong>Setting up?</strong> Create your family from <code>data/private/my-family.json</code> on this
            computer ({localFamily.members.map((m) => m.name).join(', ')}).
          </p>
          <button type="button" className="primary" disabled={busy} onClick={() => run(() => createHousehold(localFamily))}>
            Create my family
          </button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </section>
  )
}
