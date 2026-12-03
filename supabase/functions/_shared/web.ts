// Small helpers shared by every function, that don't need the internet. Tested in web.test.ts.

/** AI uses (photos and plans together) per family per day, unless the AI_DAILY_LIMIT secret says otherwise. */
export function dailyLimit(setting: string | undefined): number {
  const n = Number(setting)
  return Number.isInteger(n) && n > 0 && n <= 200 ? n : 20
}

/** Only the app's own addresses may call these functions from a browser. */
export const ALLOWED_ORIGINS = ['https://ayushagrawal240691.github.io', 'http://localhost:5173']

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

/** Trims a string and cuts it to `max` characters; anything else becomes ''. */
export const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '')
