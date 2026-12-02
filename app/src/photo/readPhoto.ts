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

/** Shrinks the photo, sends it, and returns what the AI saw. Throws an Error with a friendly message. */
export async function readLeftoversPhoto(file: File, knownItems: string[]): Promise<PhotoAnswer> {
  if (!supabase) throw new Error('Photo reading needs sign-in')
  const photo = await shrinkPhoto(file)
  const { data, error } = await supabase.functions.invoke<PhotoAnswer>('read-leftovers-photo', {
    body: { ...photo, knownItems },
  })
  if (error) {
    // The server explains what went wrong in a `message`.
    const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
    throw new Error(body?.message ?? "Couldn't reach the photo reader. Check your internet and try again.")
  }
  if (!data) throw new Error("Couldn't read that photo. Try again.")
  return data
}
