// The shapes of our data, written as TypeScript types.
// They match docs/DATA_MODEL.md, so TypeScript can warn us when data or code don't fit.

/** Every scale, with its levels ordered from lightest to strongest. */
export const SCALES = {
  spice: ['mild', 'medium', 'hot'],
  texture: ['soft', 'regular', 'hard'],
  oil: ['low', 'medium', 'high'],
  lactose: ['none', 'low', 'high'],
  fermentation: ['none', 'mild', 'high'],
  cholesterol: ['low', 'medium', 'high'],
  gutLoad: ['light', 'moderate', 'heavy'],
} as const

export type Scale = keyof typeof SCALES
export type Level<S extends Scale> = (typeof SCALES)[S][number]

/** Highest level allowed on some scales, e.g. { oil: 'low' }. */
export type Limits = { [S in Scale]?: Level<S> }

/** Diets, strictest first. */
export const DIETS = ['jain', 'veg', 'eggetarian', 'non-veg'] as const
export type Diet = (typeof DIETS)[number]

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type Meal = (typeof MEALS)[number]

/** Days in the same order as JavaScript's Date.getDay() (Sunday = 0). */
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
export type Day = (typeof DAYS)[number]

export interface DayRule {
  days: Day[]
  avoid: string[]
}

export interface Member {
  id: string
  name: string
  emoji: string
  ageGroup?: 'toddler' | 'child' | 'adult'
  diet: Diet
  priority: 'high' | 'normal'
  avoid: string[]
  dislikes: string[]
  favourites: string[]
  hardLimits: Limits
  softLimits: Limits
  swaps: Record<string, string>
  cookingTips: string[]
  dayRules: DayRule[]
  notes: string
}

export interface Family {
  family: string
  common: { hardLimits: Limits; notes?: string }
  members: Member[]
}

/** Types of leftover. A dish can take any leftover of a type, e.g. any vegetable. */
export const LEFTOVER_KINDS = ['grain', 'dal', 'dairy', 'vegetable', 'protein'] as const
export type LeftoverKind = (typeof LEFTOVER_KINDS)[number]

/** One entry in data/leftover-items.json: a leftover, its type and the names people use for it. */
export interface LeftoverItem {
  item: string
  emoji: string
  kind: LeftoverKind
  names: string[]
}

export interface Leftover {
  item: string
  quantity: string
  /** Date as YYYY-MM-DD */
  useBy: string
}

export type Dish = {
  id: string
  name: string
  meals: Meal[]
  diet: Diet
  ingredients: string[]
  usesLeftovers: string[]
  /** Types of leftover it can take, e.g. ['vegetable'] for a pulao that takes any leftover vegetable */
  usesLeftoverKinds?: LeftoverKind[]
  minutes: number
} & { [S in Scale]: Level<S> }
