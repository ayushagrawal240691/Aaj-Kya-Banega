// Sends a photo of leftovers to our server code (supabase/functions/read-leftovers-photo),
// which asks the AI what's in it. Only works for families with photo reading turned on.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../cloud/supabase'
import { normalizeItem } from '../leftoverItems'
import type { HeardLeftover } from '../voice/parseLeftovers'
import { shrinkPhoto } from './shrinkPhoto'

/** What the server sends back. */
export interface PhotoAnswer {
  items: { item: string; quantity: string; sure: boolean }[]
  hiddenContainers: number
}

/** The AI's list, in the same shape as voice input, so it uses the same review screen. Use by tomorrow, like voice. */
export function toHeard(answer: PhotoAnswer, knownItems: string[]): HeardLeftover[] {
  const heard = new Map<string, HeardLeftover>()
  for (const { item, quantity, sure } of answer.items) {
    const name = normalizeItem(item)
    if (!name || heard.has(name)) continue
    heard.set(name, { item: name, quantity, useByDays: 1, known: knownItems.includes(name), unsure: !sure })
  }
  return [...heard.values()]
}

/** How long to wait for an answer before giving up. */
export const WAIT_SECONDS = 90

/**
 * Shrinks the photo, sends it, and returns what the AI saw. Throws an Error with a friendly message.
 * `cancel` stops waiting (the Cancel button).
 */
export async function readLeftoversPhoto(file: File, knownItems: string[], cancel?: AbortSignal): Promise<PhotoAnswer> {
  if (!supabase) throw new Error('Photo reading needs sign-in')
  let photo: Awaited<ReturnType<typeof shrinkPhoto>>
  try {
    photo = await shrinkPhoto(file)
  } catch {
    throw new Error("Couldn't open that photo. Try taking it again, or pick a JPEG from the gallery.")
  }

  // Stop waiting after WAIT_SECONDS, or when Cancel is tapped.
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort('timeout'), WAIT_SECONDS * 1000)
  cancel?.addEventListener('abort', () => stop.abort('cancelled'))
  const { data, error } = await supabase.functions
    .invoke<PhotoAnswer>('read-leftovers-photo', { body: { ...photo, knownItems }, signal: stop.signal })
    .finally(() => clearTimeout(timer))

  if (stop.signal.aborted) {
    throw new Error(
      stop.signal.reason === 'cancelled'
        ? 'Stopped.'
        : `No answer after ${WAIT_SECONDS} seconds. The AI may be busy. Try again in a minute.`,
    )
  }
  if (error) {
    // The server explains what went wrong in a `message`.
    const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
    throw new Error(body?.message ?? "Couldn't reach the photo reader. Check your internet and try again.")
  }
  if (!data) throw new Error("Couldn't read that photo. Try again.")
  return data
}
