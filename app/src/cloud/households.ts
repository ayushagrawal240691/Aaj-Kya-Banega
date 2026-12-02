// Reading and writing your family and its leftovers in the database.
// The database's security rules (supabase/schema.sql) make sure you only ever get your own family.

import type { Family, Leftover, Meal } from '../engine/types'
import type { MealLogEntry } from '../engine/variety'
import { supabase } from './supabase'

export interface Household {
  id: string
  family: Family
  /** The code other family members enter to join */
  joinCode: string
  role: 'owner' | 'member'
}

interface LeftoverRow {
  item: string
  quantity: string
  use_by: string
}

// The database uses snake_case column names; the app uses camelCase.
export const fromRow = (row: LeftoverRow): Leftover => ({
  item: row.item,
  quantity: row.quantity,
  useBy: row.use_by,
})

export const toRow = (householdId: string, leftover: Leftover) => ({
  household_id: householdId,
  item: leftover.item,
  quantity: leftover.quantity,
  use_by: leftover.useBy,
})

/** What changed between two lists: leftovers to save (new or edited) and items to remove. */
export function diffLeftovers(before: Leftover[], after: Leftover[]) {
  const removed = before.filter((b) => !after.some((a) => a.item === b.item)).map((b) => b.item)
  const saved = after.filter((a) => {
    const b = before.find((x) => x.item === a.item)
    return !b || b.quantity !== a.quantity || b.useBy !== a.useBy
  })
  return { saved, removed }
}

/** Turns any error into a sentence we can show on screen. */
export function errorText(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return 'Something went wrong. Please try again.'
}

function db() {
  if (!supabase) throw new Error('Supabase is not set up')
  return supabase
}

/** The family you belong to, or null if you haven't joined one yet. */
export async function loadMyHousehold(userId: string): Promise<Household | null> {
  const { data, error } = await db()
    .from('household_members')
    .select('role, households (id, family, join_code)')
    .eq('user_id', userId)
    .order('joined_at')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data?.households) return null
  const h = data.households as unknown as { id: string; family: Family; join_code: string }
  return { id: h.id, family: h.family, joinCode: h.join_code, role: data.role as Household['role'] }
}

/** Is reading leftovers from a photo (AI) turned on for your family? False if not, or if it isn't set up. */
export async function aiEnabledForMe(): Promise<boolean> {
  const { data, error } = await db().rpc('ai_enabled_for_me')
  return !error && data === true
}

/** Creates a family with you as its owner. */
export async function createHousehold(family: Family): Promise<void> {
  const { error } = await db().rpc('create_household', { p_family: family })
  if (error) throw error
}

/** Joins the family with this code. */
export async function joinHousehold(code: string): Promise<void> {
  const { error } = await db().rpc('join_household', { p_code: code })
  if (error) throw error
}

/** Replaces the family's members and rules (owners only). */
export async function updateFamily(householdId: string, family: Family): Promise<void> {
  const { error } = await db()
    .from('households')
    .update({ family, updated_at: new Date().toISOString() })
    .eq('id', householdId)
  if (error) throw error
}

export async function fetchLeftovers(householdId: string): Promise<Leftover[]> {
  const { data, error } = await db()
    .from('leftovers')
    .select('item, quantity, use_by')
    .eq('household_id', householdId)
    .order('added_at')
  if (error) throw error
  return (data as LeftoverRow[]).map(fromRow)
}

/** Saves only what changed between `before` and `after`. */
export async function saveLeftoverChanges(householdId: string, before: Leftover[], after: Leftover[]) {
  const { saved, removed } = diffLeftovers(before, after)
  if (saved.length > 0) {
    const { error } = await db()
      .from('leftovers')
      .upsert(saved.map((l) => toRow(householdId, l)), { onConflict: 'household_id,item' })
    if (error) throw error
  }
  if (removed.length > 0) {
    const { error } = await db().from('leftovers').delete().eq('household_id', householdId).in('item', removed)
    if (error) throw error
  }
}

// ---- Meal history (supabase/002_meal_history.sql) ----

interface MealRow {
  date: string
  meal: Meal
  dish_id: string
}

/** Meals chosen on or after `since` (YYYY-MM-DD). */
export async function fetchHistory(householdId: string, since: string): Promise<MealLogEntry[]> {
  const { data, error } = await db()
    .from('meal_log')
    .select('date, meal, dish_id')
    .eq('household_id', householdId)
    .gte('date', since)
  if (error) throw error
  return (data as MealRow[]).map((r) => ({ date: r.date, meal: r.meal, dishId: r.dish_id }))
}

/** Sets (or, with dishId null, clears) the dish chosen for one meal on one day. */
export async function saveMealChoice(householdId: string, date: string, meal: Meal, dishId: string | null) {
  const query = db().from('meal_log')
  const { error } = dishId
    ? await query.upsert({ household_id: householdId, date, meal, dish_id: dishId }, { onConflict: 'household_id,date,meal' })
    : await query.delete().eq('household_id', householdId).eq('date', date).eq('meal', meal)
  if (error) throw error
}
