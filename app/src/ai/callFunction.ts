// Calls one of our server functions (supabase/functions/), with a time limit and a Cancel.
// Used by photo reading and AI meal plans.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../cloud/supabase'

/** How long to wait for an answer before giving up. */
export const WAIT_SECONDS = 90

/**
 * Sends `body` to the server function `name` and returns its answer. Throws an Error with a
 * friendly message. `cancel` stops waiting (the Cancel button).
 */
export async function callFunction<T>(
  name: string,
  body: unknown,
  { cancel, unreachable }: { cancel?: AbortSignal; unreachable: string },
): Promise<T> {
  if (!supabase) throw new Error('This needs sign-in')

  // Stop waiting after WAIT_SECONDS, or when Cancel is tapped.
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort('timeout'), WAIT_SECONDS * 1000)
  cancel?.addEventListener('abort', () => stop.abort('cancelled'))
  const { data, error } = await supabase.functions
    .invoke<T>(name, { body: body as Record<string, unknown>, signal: stop.signal })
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
    const answer = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
    throw new Error(answer?.message ?? unreachable)
  }
  if (!data) throw new Error('No answer came back. Try again.')
  return data
}
