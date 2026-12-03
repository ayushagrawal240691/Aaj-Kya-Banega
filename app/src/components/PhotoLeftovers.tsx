import { useEffect, useRef, useState } from 'react'
import type { Leftover } from '../engine/types'
import { dateInDays } from '../leftovers'
import { readLeftoversPhoto, toHeard } from '../photo/readPhoto'
import type { HeardLeftover } from '../voice/parseLeftovers'
import { HeardList } from './HeardList'

interface Props {
  /** Leftovers our dishes know how to use */
  knownItems: string[]
  today: Date
  onAdd: (leftovers: Leftover[]) => void
}

/** Take (or pick) a photo of the leftovers; the AI lists what it sees; check the list, then add it all. */
export function PhotoLeftovers({ knownItems, today, onAdd }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const [heard, setHeard] = useState<HeardLeftover[] | null>(null)
  const [hidden, setHidden] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(0)
  const cancel = useRef<AbortController | null>(null)

  // Count the seconds while waiting, so it's clear something is happening.
  useEffect(() => {
    if (!reading) return
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(tick)
  }, [reading])

  async function read(file: File | undefined) {
    if (!file) return
    setReading(true)
    setSeconds(0)
    setError(null)
    setHeard(null)
    cancel.current = new AbortController()
    try {
      const answer = await readLeftoversPhoto(file, knownItems, cancel.current.signal)
      setHeard(toHeard(answer, knownItems))
      setHidden(answer.hiddenContainers)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setReading(false)
      if (input.current) input.current.value = '' // so the same photo can be picked again
    }
  }

  function addAll() {
    if (!heard) return
    onAdd(heard.map((h) => ({ item: h.item, quantity: h.quantity, useBy: dateInDays(today, h.useByDays) })))
    setHeard(null)
  }

  return (
    <div className="photo">
      <div className="voice-row">
        <button type="button" className="mic" disabled={reading} onClick={() => input.current?.click()}>
          {reading ? `👀 Looking at your photo… ${seconds}s` : '📷 Photo of leftovers'}
        </button>
        {reading && (
          <button type="button" className="link" onClick={() => cancel.current?.abort()}>
            Cancel
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => read(e.target.files?.[0])}
          aria-label="Photo of your leftovers"
        />
      </div>
      {reading && seconds >= 20 && <p className="hint">Still looking… this can take up to a minute.</p>}
      {!heard && !reading && !error && (
        <p className="hint">Put the bowls on the counter, open the lids, and take one photo. ✨ Uses AI.</p>
      )}
      {error && <p className="error">{error}</p>}

      {heard && heard.length === 0 && (
        <p className="hint">Couldn’t spot any leftovers in that photo. Try again with the lids off.</p>
      )}
      {heard && heard.length > 0 && (
        <HeardList
          heard={heard}
          label="I can see:"
          onRemove={(item) => setHeard(heard.filter((h) => h.item !== item))}
          onAddAll={addAll}
        />
      )}
      {heard && hidden > 0 && (
        <p className="hint">
          📦 {hidden} closed container{hidden === 1 ? '' : 's'} I couldn’t see into. Add {hidden === 1 ? 'it' : 'them'} by
          voice or below.
        </p>
      )}
    </div>
  )
}
