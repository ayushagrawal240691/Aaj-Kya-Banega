import { useState } from 'react'
import { DAYS, DIETS, SCALES } from '../engine/types'
import type { Day, Diet, Dish, Family, Level, Limits, Member, Scale } from '../engine/types'
import { cleanFamily, makeId, newMember, parseList, setLimit, validateFamily } from '../familyEdit'

const DIET_LABELS: Record<Diet, string> = {
  jain: 'Jain',
  veg: 'Veg',
  eggetarian: 'Eggetarian',
  'non-veg': 'Non-veg (eats everything)',
}

const SCALE_LABELS: Record<Scale, string> = {
  spice: 'Spice',
  texture: 'Hard to chew',
  oil: 'Oil',
  lactose: 'Lactose',
  fermentation: 'Fermented',
  cholesterol: 'Cholesterol',
  gutLoad: 'Heavy on the gut',
}

const DAY_LABELS: Record<Day, string> = {
  mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun',
}
const WEEK: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

interface Props {
  family: Family
  dishes: Dish[]
  onSave: (family: Family) => Promise<void>
  onCancel: () => void
}

/** The owner's editor for the whole family. Nothing is saved until "Save". */
export function FamilyEditor({ family, dishes, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(family)
  const [newIds, setNewIds] = useState<string[]>([])
  const [problems, setProblems] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const updateMember = (id: string, changes: Partial<Member>) =>
    setDraft({ ...draft, members: draft.members.map((m) => (m.id === id ? { ...m, ...changes } : m)) })

  function addMember() {
    const m = newMember(draft.members)
    setDraft({ ...draft, members: [...draft.members, m] })
    setNewIds([...newIds, m.id])
  }

  function removeMember(m: Member) {
    if (confirm(`Remove ${m.name || 'this member'} from the family?`)) {
      setDraft({ ...draft, members: draft.members.filter((x) => x.id !== m.id) })
    }
  }

  async function save() {
    const found = validateFamily(draft)
    setProblems(found)
    if (found.length > 0) return
    // New members get their id from the name they ended up with ("Nani" → "nani").
    const taken = draft.members.filter((m) => !newIds.includes(m.id)).map((m) => m.id)
    const members = draft.members.map((m) => {
      if (!newIds.includes(m.id)) return m
      const id = makeId(m.name, taken)
      taken.push(id)
      return { ...m, id }
    })
    setSaving(true)
    try {
      await onSave(cleanFamily({ ...draft, members }))
    } catch (e) {
      setProblems([e instanceof Error ? e.message : 'Couldn’t save. Please try again.'])
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel editor">
      <h2>✏️ Edit family</h2>

      <label className="field">
        Family name
        <input value={draft.family} onChange={(e) => setDraft({ ...draft, family: e.target.value })} />
      </label>

      <div className="field">
        <span>For everyone (strict)</span>
        <div className="limits">
          {(Object.keys(SCALES) as Scale[]).map((scale) => (
            <LimitSelect
              key={scale}
              scale={scale}
              limits={draft.common.hardLimits}
              text={(level) => `${SCALE_LABELS[scale]}: ${level ? `at most ${level}` : 'no limit'}`}
              onChange={(hardLimits) => setDraft({ ...draft, common: { ...draft.common, hardLimits } })}
            />
          ))}
        </div>
      </div>

      {draft.members.map((m) => (
        <MemberEditor
          key={m.id}
          member={m}
          dishes={dishes}
          startOpen={newIds.includes(m.id)}
          onChange={(changes) => updateMember(m.id, changes)}
          onRemove={() => removeMember(m)}
        />
      ))}

      <button type="button" className="pick" onClick={addMember}>
        + Add family member
      </button>

      {problems.length > 0 && (
        <ul className="error">
          {problems.map((p) => (
            <li key={p}>⚠️ {p}</li>
          ))}
        </ul>
      )}

      <div className="actions">
        <button type="button" className="primary" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save family'}
        </button>
        <button type="button" className="link" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </section>
  )
}

interface MemberProps {
  member: Member
  dishes: Dish[]
  startOpen: boolean
  onChange: (changes: Partial<Member>) => void
  onRemove: () => void
}

function MemberEditor({ member: m, dishes, startOpen, onChange, onRemove }: MemberProps) {
  const ruleCount =
    m.avoid.length + Object.keys(m.hardLimits).length + Object.keys(m.softLimits).length + m.dayRules.length

  return (
    <details className="member-editor" open={startOpen}>
      <summary>
        <span className="chip-emoji">{m.emoji}</span> <strong>{m.name || 'New member'}</strong>
        {m.priority === 'high' && ' ⭐'}
        <small>
          {' '}
          · {DIET_LABELS[m.diet]} · {ruleCount === 0 ? 'no rules' : `${ruleCount} rule${ruleCount === 1 ? '' : 's'}`}
        </small>
      </summary>

      <div className="member-fields">
        <div className="row">
          <label className="field">
            Name
            <input value={m.name} onChange={(e) => onChange({ name: e.target.value })} />
          </label>
          <label className="field small">
            Emoji
            <input value={m.emoji} onChange={(e) => onChange({ emoji: e.target.value })} />
          </label>
          <label className="field">
            Age
            <select
              value={m.ageGroup ?? ''}
              onChange={(e) => onChange({ ageGroup: (e.target.value || undefined) as Member['ageGroup'] })}
            >
              <option value="">—</option>
              <option value="toddler">Toddler</option>
              <option value="child">Child</option>
              <option value="adult">Adult</option>
            </select>
          </label>
          <label className="field">
            Diet
            <select value={m.diet} onChange={(e) => onChange({ diet: e.target.value as Diet })}>
              {DIETS.map((d) => (
                <option key={d} value={d}>
                  {DIET_LABELS[d]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={m.priority === 'high'}
            onChange={(e) => onChange({ priority: e.target.checked ? 'high' : 'normal' })}
          />
          ⭐ Their needs come first (dishes that don't suit them are never suggested)
        </label>

        <ListInput
          label="Must not have (strict)"
          hint="Ingredients, separated by commas, e.g. mutton, milk"
          value={m.avoid}
          onChange={(avoid) => onChange({ avoid })}
        />
        <ListInput
          label="Would rather not have"
          hint="e.g. karela, lauki"
          value={m.dislikes}
          onChange={(dislikes) => onChange({ dislikes })}
        />

        <div className="field">
          <span>Limits</span>
          <p className="hint">Strict: dishes above this are ruled out for them. Prefer: dishes above it score lower.</p>
          <div className="limits two">
            {(Object.keys(SCALES) as Scale[]).map((scale) => (
              <div key={scale} className="limit-row">
                <span>{SCALE_LABELS[scale]}</span>
                <LimitSelect
                  scale={scale}
                  limits={m.hardLimits}
                  text={(level) => (level ? `Strict: at most ${level}` : 'Strict: none')}
                  onChange={(hardLimits) => onChange({ hardLimits })}
                />
                <LimitSelect
                  scale={scale}
                  limits={m.softLimits}
                  text={(level) => (level ? `Prefer: at most ${level}` : 'Prefer: any')}
                  onChange={(softLimits) => onChange({ softLimits })}
                />
              </div>
            ))}
          </div>
        </div>

        <SwapsInput value={m.swaps} onChange={(swaps) => onChange({ swaps })} />

        <div className="field">
          <span>Favourite dishes</span>
          <div className="chips">
            {dishes.map((d) => {
              const on = m.favourites.includes(d.id)
              return (
                <button
                  type="button"
                  key={d.id}
                  className={`pick ${on ? 'selected' : ''}`}
                  aria-pressed={on}
                  onClick={() =>
                    onChange({ favourites: on ? m.favourites.filter((f) => f !== d.id) : [...m.favourites, d.id] })
                  }
                >
                  {d.name}
                </button>
              )
            })}
          </div>
        </div>

        <div className="field">
          <span>Day rules</span>
          <p className="hint">Things they don't eat on certain days, e.g. no eggs on Tuesdays.</p>
          {m.dayRules.map((rule, i) => (
            <div key={i} className="day-rule">
              <div className="chips">
                {WEEK.map((day) => {
                  const on = rule.days.includes(day)
                  return (
                    <button
                      type="button"
                      key={day}
                      className={`pick small ${on ? 'selected' : ''}`}
                      aria-pressed={on}
                      onClick={() => {
                        const days = on ? rule.days.filter((x) => x !== day) : DAYS.filter((x) => x === day || rule.days.includes(x))
                        onChange({ dayRules: m.dayRules.map((r, j) => (j === i ? { ...r, days } : r)) })
                      }}
                    >
                      {DAY_LABELS[day]}
                    </button>
                  )
                })}
              </div>
              <ListInput
                label="No"
                hint="e.g. eggs, chicken"
                value={rule.avoid}
                onChange={(avoid) => onChange({ dayRules: m.dayRules.map((r, j) => (j === i ? { ...r, avoid } : r)) })}
              />
              <button
                type="button"
                className="link"
                onClick={() => onChange({ dayRules: m.dayRules.filter((_, j) => j !== i) })}
              >
                Remove day rule
              </button>
            </div>
          ))}
          <button type="button" className="link" onClick={() => onChange({ dayRules: [...m.dayRules, { days: [], avoid: [] }] })}>
            + Add a day rule
          </button>
        </div>

        <LinesInput
          label="Cooking tips (one per line)"
          hint="Shown on dish cards, e.g. Use less oil"
          value={m.cookingTips}
          onChange={(cookingTips) => onChange({ cookingTips })}
        />

        <label className="field">
          Notes (for people; not used for suggestions)
          <textarea rows={2} value={m.notes} onChange={(e) => onChange({ notes: e.target.value })} />
        </label>

        <button type="button" className="link danger" onClick={onRemove}>
          Remove {m.name || 'this member'}
        </button>
      </div>
    </details>
  )
}

/** A dropdown for one limit: none, or "at most" one of the scale's levels. */
function LimitSelect({
  scale,
  limits,
  text,
  onChange,
}: {
  scale: Scale
  limits: Limits
  /** The words for each option; null is "no limit" */
  text: (level: string | null) => string
  onChange: (limits: Limits) => void
}) {
  // The strongest level isn't offered: "at most hot" is the same as no limit.
  const levels = SCALES[scale].slice(0, -1) as readonly string[]
  return (
    <select
      aria-label={text(null)}
      value={limits[scale] ?? ''}
      onChange={(e) => onChange(setLimit(limits, scale, (e.target.value || null) as Level<typeof scale> | null))}
    >
      <option value="">{text(null)}</option>
      {levels.map((level) => (
        <option key={level} value={level}>
          {text(level)}
        </option>
      ))}
    </select>
  )
}

/** A comma-separated list. Keeps what you type, so commas and spaces don't jump around. */
function ListInput({ label, hint, value, onChange }: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join(', '))
  return (
    <label className="field">
      {label}
      <input
        value={text}
        placeholder={hint}
        onChange={(e) => {
          setText(e.target.value)
          onChange(parseList(e.target.value))
        }}
      />
    </label>
  )
}

/** One item per line, keeping capitals (for cooking tips). */
function LinesInput({ label, hint, value, onChange }: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join('\n'))
  return (
    <label className="field">
      {label}
      <textarea
        rows={2}
        value={text}
        placeholder={hint}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value.split('\n'))
        }}
      />
    </label>
  )
}

/** "Instead of X, use Y" rows. */
function SwapsInput({ value, onChange }: { value: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  const [rows, setRows] = useState(() => Object.entries(value))

  function update(next: [string, string][]) {
    setRows(next)
    onChange(Object.fromEntries(next.filter(([from]) => from.trim())))
  }

  return (
    <div className="field">
      <span>Swaps</span>
      <p className="hint">If a dish has something they avoid, show a tip to use this instead.</p>
      {rows.map(([from, to], i) => (
        <div key={i} className="swap-row">
          <input
            aria-label="Instead of"
            placeholder="Instead of, e.g. milk"
            value={from}
            onChange={(e) => update(rows.map((r, j) => (j === i ? [e.target.value, r[1]] : r)))}
          />
          <span>→</span>
          <input
            aria-label="Use"
            placeholder="use, e.g. lactose-free milk"
            value={to}
            onChange={(e) => update(rows.map((r, j) => (j === i ? [r[0], e.target.value] : r)))}
          />
          <button type="button" className="remove" aria-label="Remove swap" onClick={() => update(rows.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="link" onClick={() => update([...rows, ['', '']])}>
        + Add a swap
      </button>
    </div>
  )
}
