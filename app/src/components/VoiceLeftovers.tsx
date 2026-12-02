import { useState } from 'react'
import type { Leftover } from '../engine/types'
import { HeardList } from './HeardList'
import { dateInDays } from '../leftovers'
import { parseLeftovers } from '../voice/parseLeftovers'
import { useSpeech } from '../voice/useSpeech'

interface Props {
  /** Leftovers our dishes know how to use */
  knownItems: string[]
  today: Date
  onAdd: (leftovers: Leftover[]) => void
}

/** Say (or type) what's left in one sentence, check what was understood, then add it all. */
export function VoiceLeftovers({ knownItems, today, onAdd }: Props) {
  const [text, setText] = useState('')
  const [lang, setLang] = useState('en-IN')
  const [removed, setRemoved] = useState<string[]>([])

  function changeText(value: string) {
    setText(value)
    setRemoved([])
  }

  const speech = useSpeech(changeText)
  const heard = parseLeftovers(text, knownItems).filter((h) => !removed.includes(h.item))

  function addAll() {
    onAdd(heard.map((h) => ({ item: h.item, quantity: h.quantity, useBy: dateInDays(today, h.useByDays) })))
    changeText('')
  }

  return (
    <div className="voice">
      {speech.supported && (
        <div className="voice-row">
          <button
            type="button"
            className={`mic ${speech.listening ? 'listening' : ''}`}
            onClick={() => (speech.listening ? speech.stop() : speech.start(lang))}
          >
            {speech.listening ? '⏹️ Done' : '🎤 Tell me what’s left'}
          </button>
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language to listen in">
            <option value="en-IN">English</option>
            <option value="hi-IN">हिंदी</option>
          </select>
        </div>
      )}

      {speech.listening && (
        <p className="hint">Listening… try “2 bowls of chawal, half katori dal and 5 rotis”</p>
      )}
      {speech.error && <p className="error">{speech.error}</p>}

      <textarea
        value={text}
        onChange={(e) => changeText(e.target.value)}
        rows={2}
        aria-label="What's left, in your own words"
        placeholder={`${speech.supported ? 'Or type it' : 'Type it'}: 2 bowls rice, half katori dal, 5 rotis, use the rice today`}
      />

      {heard.length > 0 && (
        <HeardList
          heard={heard}
          label="I understood:"
          onRemove={(item) => setRemoved([...removed, item])}
          onAddAll={addAll}
        />
      )}

      {text.trim() !== '' && heard.length === 0 && !speech.listening && (
        <p className="hint">Couldn’t find any leftovers in that. Try “2 bowls of rice and some dal”.</p>
      )}
    </div>
  )
}
