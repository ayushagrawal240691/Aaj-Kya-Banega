// Sends a photo of leftovers to our server code (supabase/functions/read-leftovers-photo),
// which asks the AI what's in it. Only works for families with photo reading turned on.

import { callFunction } from '../ai/callFunction'
import { supabase } from '../cloud/supabase'
import { normalizeItem } from '../leftoverItems'
import type { HeardLeftover } from '../voice/parseLeftovers'
import { shrinkPhoto } from './shrinkPhoto'

/** What the server sends back. */
export interface PhotoAnswer {
  items: { item: string; quantity: string; sure: boolean }[]
  hiddenContainers: number
}

/** The AI's list, in the same shape as voice input, so it uses the same review screen.  */
export function toHeard(answer: PhotoAnswer, knownItems: string[]): HeardLeftover[] {
  const heard = new Map<string, HeardLeftover>()
  for (const { item, quantity, sure } of answer.items) {
    const name = normalizeItem(item)
    if (!name || heard.has(name)) continue
    heard.set(name, { item: name, quantity, useByDays: 1, known: knownItems.includes(name), unsure: !sure })
  }
  return [...heard.values()]
}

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
  return callFunction<PhotoAnswer>(
    'read-leftovers-photo',
    { ...photo, knownItems },
    { cancel, unreachable: "Couldn't reach the photo reader. Check your internet and try again." },
  )
}
