// The parts of reading a photo that don't need the internet: checking what the app sent,
// the instructions for the AI, and tidying its answer. Tested in photo.test.ts.

// Which AI reads the photo: OpenAI if the OPENAI_API_KEY secret is set, otherwise Claude
// (ANTHROPIC_API_KEY). Each has a cheap model (the default) and a smarter one; the most
// expensive models are left out on purpose.
export const MODELS = {
  openai: ['gpt-6-luna', 'gpt-6.1-sol', 'gpt-6.2-sol'],
  anthropic: ['claude-haiku-5-5', 'claude-sonnet-5-5'],
} as const
export type Provider = keyof typeof MODELS

export function pickProvider(keys: { openai?: string; anthropic?: string }): Provider | null {
  if (keys.openai?.trim()) return 'openai'
  if (keys.anthropic?.trim()) return 'anthropic'
  return null
}

/** The cheap model unless the AI_MODEL secret picks another allowed one for this provider. */
export function pickModel(provider: Provider, setting: string | undefined): string {
  const allowed: readonly string[] = MODELS[provider]
  return allowed.find((m) => m === setting?.trim()) ?? allowed[0]
}

/** Photos per family per day, unless the AI_DAILY_LIMIT secret says otherwise. */
export function dailyLimit(setting: string | undefined): number {
  const n = Number(setting)
  return Number.isInteger(n) && n > 0 && n <= 200 ? n : 20
}

const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
type MediaType = (typeof MEDIA_TYPES)[number]

/** The app shrinks photos to about 200 KB; this leaves plenty of room but stops huge uploads. */
export const MAX_IMAGE_CHARS = 2_500_000

export interface PhotoRequest {
  image: string
  mediaType: MediaType
  knownItems: string[]
}

/** Checks what the app sent. Returns the request, or a message saying what's wrong. */
export function readRequest(body: unknown): PhotoRequest | string {
  if (typeof body !== 'object' || body === null) return 'Expected a JSON body'
  const { image, mediaType, knownItems } = body as Record<string, unknown>
  if (typeof image !== 'string' || image.length === 0) return 'No photo was sent'
  if (image.length > MAX_IMAGE_CHARS) return 'The photo is too big'
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return 'The photo is not in the expected format'
  if (!MEDIA_TYPES.includes(mediaType as MediaType)) return 'Only JPEG, PNG or WebP photos'
  const items = Array.isArray(knownItems)
    ? knownItems.filter((i): i is string => typeof i === 'string' && /^[a-z][a-z ]{0,39}$/.test(i)).slice(0, 100)
    : []
  return { image, mediaType: mediaType as MediaType, knownItems: items }
}

export const SYSTEM_PROMPT = `You help an Indian family plan meals around their leftovers.
You get one photo, usually of bowls, katoris, plates and containers of leftover home-cooked food
taken out of the fridge. List each leftover food you can see.

- Name each food in plain lowercase English. When it matches a name in the known list, use that
  exact name (for example "dal", not "yellow dal" or "daal"). Otherwise use a short common name.
- Give a rough amount in household terms: "1 bowl", "half katori", "4 rotis", "1 plate".
  Use an empty string if you can't tell.
- Set "sure" to false when you're guessing, for example dal vs sambar, or curd vs raita.
- Count closed or covered containers whose food you can't see in "hidden_containers"; don't guess
  what's inside them.
- Leave out things that aren't leftover food: empty dishes, cutlery, packaged items, the counter.
- If there's no food in the photo, return an empty list.`

/** The shape the AI must answer in (structured output). */
export const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          quantity: { type: 'string' },
          sure: { type: 'boolean' },
        },
        required: ['name', 'quantity', 'sure'],
        additionalProperties: false,
      },
    },
    hidden_containers: { type: 'integer' },
  },
  required: ['items', 'hidden_containers'],
  additionalProperties: false,
} as const

export function userPrompt(knownItems: string[]): string {
  return knownItems.length > 0
    ? `Known leftover names: ${knownItems.join(', ')}.\n\nWhat leftovers are in this photo?`
    : 'What leftovers are in this photo?'
}

export interface PhotoItem {
  item: string
  quantity: string
  sure: boolean
}

export interface PhotoAnswer {
  items: PhotoItem[]
  hiddenContainers: number
}

/** Tidies the AI's answer: trims, lowercases, drops blanks and repeats, keeps it short. */
export function cleanAnswer(text: string): PhotoAnswer {
  const raw = JSON.parse(text) as { items?: unknown; hidden_containers?: unknown }
  const seen = new Set<string>()
  const items: PhotoItem[] = []
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    const name = typeof entry?.name === 'string' ? entry.name.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40) : ''
    if (!name || seen.has(name)) continue
    seen.add(name)
    items.push({
      item: name,
      quantity: typeof entry.quantity === 'string' ? entry.quantity.trim().slice(0, 30) : '',
      sure: entry.sure !== false,
    })
  }
  const hidden = Number(raw.hidden_containers)
  return { items: items.slice(0, 20), hiddenContainers: Number.isInteger(hidden) && hidden > 0 ? hidden : 0 }
}

/** Only the app's own addresses may call this from a browser. */
export const ALLOWED_ORIGINS = ['https://ayushagrawal240691.github.io', 'http://localhost:5173']

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}
