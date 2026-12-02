import type { HeardLeftover } from '../voice/parseLeftovers'

function whenLabel(days: number): string {
  if (days === 0) return 'use today'
  if (days === 1) return 'use by tomorrow'
  return `use in ${days} days`
}

interface Props {
  heard: HeardLeftover[]
  onRemove: (item: string) => void
  onAddAll: () => void
  /** What to call the list, e.g. "I understood:" */
  label: string
}

/** Leftovers found in what you said or in a photo: check them, remove any that are wrong, then add them all. */
export function HeardList({ heard, onRemove, onAddAll, label }: Props) {
  return (
    <div className="heard">
      <p className="label">{label}</p>
      <ul className="chips">
        {heard.map((h) => (
          <li key={h.item} className={`chip leftover ${h.known ? '' : 'unknown'} ${h.unsure ? 'unsure' : ''}`}>
            {h.unsure && <span title="Not sure about this one">🤔 </span>}
            {h.item}
            {!h.known && ' ?'}
            {h.quantity && ` · ${h.quantity}`}
            <small> · {whenLabel(h.useByDays)}</small>
            <button type="button" className="remove" onClick={() => onRemove(h.item)} aria-label={`Don't add ${h.item}`}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      {heard.some((h) => h.unsure) && <p className="hint">🤔 = a guess. Remove it if it's wrong.</p>}
      {heard.some((h) => !h.known) && (
        <p className="hint">Items with a ? aren’t used by any dish yet, so they won’t change the suggestions.</p>
      )}
      <button type="button" className="primary" onClick={onAddAll}>
        + Add {heard.length === 1 ? 'this' : `these ${heard.length}`}
      </button>
    </div>
  )
}
