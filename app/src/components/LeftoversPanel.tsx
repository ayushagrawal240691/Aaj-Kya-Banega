import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Dish, Leftover } from '../engine/types'
import { addLeftover, dateInDays, daysUntil, removeLeftover, usableLeftovers } from '../leftovers'
import { emojiFor, normalizeItem } from '../leftoverItems'
import { PhotoLeftovers } from './PhotoLeftovers'
import { VoiceLeftovers } from './VoiceLeftovers'

// The most common leftovers, offered as one-tap buttons. Anything else can be typed or said.
const QUICK_PICKS = [
  'rice', 'roti', 'dal', 'curd', 'mixed vegetables', 'boiled potatoes', 'beans', 'paneer', 'bread', 'rajma', 'chicken',
]

const USE_BY_CHOICES = [
  { days: 0, label: 'Today' },
  { days: 1, label: 'Tomorrow' },
  { days: 2, label: 'In 2 days' },
  { days: 3, label: 'In 3 days' },
]

function expiryText(useBy: string, today: Date): string {
  const days = daysUntil(useBy, today)
  if (days < 0) return 'past its date'
  if (days === 0) return 'use today'
  if (days === 1) return 'use by tomorrow'
  return `use in ${days} days`
}

interface Props {
  leftovers: Leftover[]
  onChange: (leftovers: Leftover[]) => void
  dishes: Dish[]
  today: Date
  /** Show "Photo of leftovers" (AI; only for families that have it turned on) */
  photoReading?: boolean
}

/** Shows the leftovers and lets you add or remove them. */
export function LeftoversPanel({ leftovers, onChange, dishes, today, photoReading = false }: Props) {
  const [item, setItem] = useState('')
  const [quantity, setQuantity] = useState('')
  const [useByDays, setUseByDays] = useState(1)
  const quantityInput = useRef<HTMLInputElement>(null)

  const known = usableLeftovers(dishes)
  const quickPicks = QUICK_PICKS.filter((k) => known.includes(k) && !leftovers.some((l) => l.item === k))
  const typed = normalizeItem(item)
  const noDishUsesIt = typed !== '' && !known.includes(typed)

  function pick(name: string) {
    setItem(name)
    quantityInput.current?.focus()
  }

  function add(event: FormEvent) {
    event.preventDefault() // stop the browser reloading the page, which forms do by default
    onChange(addLeftover(leftovers, { item, quantity, useBy: dateInDays(today, useByDays) }))
    setItem('')
    setQuantity('')
    setUseByDays(1)
  }

  return (
    <section className="panel leftovers-panel">
      <h2>🥡 Leftovers to use up</h2>

      {leftovers.length === 0 ? (
        <p className="empty">Nothing yet. What's left over from yesterday or sitting in the fridge?</p>
      ) : (
        <ul className="chips">
          {leftovers.map((l) => (
            <li key={l.item} className={`chip leftover ${daysUntil(l.useBy, today) < 0 ? 'expired' : ''}`}>
              <span className="chip-emoji">{emojiFor(l.item)}</span> {l.item}
              {l.quantity && ` · ${l.quantity}`}
              <small> · {expiryText(l.useBy, today)}</small>
              <button
                type="button"
                className="remove"
                onClick={() => onChange(removeLeftover(leftovers, l.item))}
                aria-label={`Remove ${l.item}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      {photoReading && (
        <PhotoLeftovers
          knownItems={known}
          today={today}
          onAdd={(found) => onChange(found.reduce((list, l) => addLeftover(list, l), leftovers))}
        />
      )}

      <VoiceLeftovers
        knownItems={known}
        today={today}
        onAdd={(heard) => onChange(heard.reduce((list, l) => addLeftover(list, l), leftovers))}
      />

      <form className="add-leftover" onSubmit={add}>
        <p className="or">or add one at a time</p>
        {quickPicks.length > 0 && (
          <div className="quick-picks">
            <span className="label">Quick add:</span>
            {quickPicks.map((k) => (
              <button type="button" key={k} className={`pick ${typed === k ? 'selected' : ''}`} onClick={() => pick(k)}>
                {emojiFor(k)} {k}
              </button>
            ))}
          </div>
        )}

        <div className="fields">
          <label>
            What
            <input
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder="e.g. rice"
              list="known-leftovers"
              required
            />
            <datalist id="known-leftovers">
              {known.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </label>
          <label>
            <span>
              How much <span className="optional">(optional)</span>
            </span>
            <input
              ref={quantityInput}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 2 bowls"
            />
          </label>
        </div>

        <div className="use-by" role="group" aria-label="Use by">
          <span className="label">Use by:</span>
          {USE_BY_CHOICES.map((c) => (
            <button
              type="button"
              key={c.days}
              className={`pick ${useByDays === c.days ? 'selected' : ''}`}
              aria-pressed={useByDays === c.days}
              onClick={() => setUseByDays(c.days)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {noDishUsesIt && (
          <p className="hint">No dish uses "{typed}" yet, so it won't change the suggestions.</p>
        )}

        <div className="actions">
          <button type="submit" className="primary">
            + Add leftover
          </button>
          {leftovers.length > 0 && (
            <button type="button" className="link" onClick={() => onChange([])}>
              Clear all
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
