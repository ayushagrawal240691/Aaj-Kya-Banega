// Speech to text using the browser's built-in speech recognition (the Web Speech API).
// Free and needs no server of our own. Works in Chrome, Edge and Safari; not in Firefox.
// Note: Chrome and Edge send the audio to Google / Microsoft to turn it into text.

import { useEffect, useRef, useState } from 'react'

// Browsers don't all ship types for this API, so we describe the small part we use.
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionConstructor = new () => Recognition

function getRecognition(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow it in the browser to use voice.',
  'service-not-allowed': 'Voice isn’t available in this browser. Try Chrome, Edge or Safari, or type instead.',
  'no-speech': 'Didn’t hear anything. Tap the mic and try again.',
  'audio-capture': 'No microphone found.',
  network: 'Voice needs an internet connection.',
}

/** Listens and calls onText with everything heard so far, as it's heard. */
export function useSpeech(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognition = useRef<Recognition | null>(null)
  const supported = getRecognition() !== undefined

  // Stop listening if the screen goes away.
  useEffect(() => () => recognition.current?.abort(), [])

  function start(lang: string) {
    const Recognition = getRecognition()
    if (!Recognition) return
    const r = new Recognition()
    r.lang = lang
    r.continuous = true // keep listening through short pauses
    r.interimResults = true // show words as they're recognised
    r.onresult = (event) => {
      const text = Array.from(event.results, (result) => result[0].transcript).join(' ')
      onText(text.replace(/\s+/g, ' ').trim())
    }
    r.onerror = (event) => {
      if (event.error !== 'aborted') setError(ERRORS[event.error] ?? `Couldn’t listen (${event.error}).`)
    }
    r.onend = () => setListening(false)

    recognition.current = r
    setError(null)
    setListening(true)
    r.start()
  }

  function stop() {
    recognition.current?.stop()
  }

  return { supported, listening, error, start, stop }
}
