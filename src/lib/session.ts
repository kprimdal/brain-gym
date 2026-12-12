import { addDays, withinLastDays } from './dates'
import { createRng, hashString } from './rng'
import { CATEGORIES, type Category, type GameKind } from './types'
import type { DailySlot } from './storage'

/**
 * Pure daily-session picker. No storage access here, so it is easy to test.
 *
 * A session is one long puzzle and two drills, each from a different category
 * where possible. The pick is seeded by the date and weighted towards the
 * categories played least in the 7 days before that date (so it is stable all
 * day, whatever is played today).
 */

export interface PickerGame {
  id: string
  category: Category
  kind: GameKind
}

export interface PickerRecord {
  category: Category
  day: string
}

/** The slot layout of a daily session. */
export const DAILY_LAYOUT: readonly GameKind[] = ['long', 'drill', 'drill']

/** Weight per category: 1 / (1 + plays in the 7 days before `day`). */
export function categoryWeights(day: string, history: readonly PickerRecord[]): Record<Category, number> {
  const plays = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>
  const yesterday = addDays(day, -1)
  for (const r of history) {
    if (withinLastDays(r.day, yesterday, 7)) plays[r.category] += 1
  }
  return Object.fromEntries(CATEGORIES.map((c) => [c, 1 / (1 + plays[c])])) as Record<Category, number>
}

/**
 * Picks one game for a slot. Prefers categories not in `usedCategories`; if
 * none are left it allows repeats (still never a game in `excludeIds`).
 * Each category gets its weight once, split evenly among its games, so a
 * category with many games is not favoured over one with few.
 */
function pickOne(
  rng: ReturnType<typeof createRng>,
  games: readonly PickerGame[],
  kind: GameKind,
  excludeIds: ReadonlySet<string>,
  usedCategories: ReadonlySet<Category>,
  weights: Record<Category, number>,
): PickerGame | null {
  const pool = games.filter((g) => g.kind === kind && !excludeIds.has(g.id))
  if (pool.length === 0) return null
  const fresh = pool.filter((g) => !usedCategories.has(g.category))
  const candidates = fresh.length > 0 ? fresh : pool
  const perCategory = new Map<Category, number>()
  for (const g of candidates) perCategory.set(g.category, (perCategory.get(g.category) ?? 0) + 1)
  const w = candidates.map((g) => weights[g.category] / perCategory.get(g.category)!)
  return candidates[rng.weightedIndex(w)]
}

export function slotSeed(day: string, index: number, gameId: string): number {
  return hashString(`${day}:${index}:${gameId}`)
}

export function pickDaily(day: string, games: readonly PickerGame[], history: readonly PickerRecord[]): DailySlot[] {
  // Stable ordering so the result does not depend on discovery order.
  const sorted = [...games].sort((a, b) => a.id.localeCompare(b.id))
  const rng = createRng(hashString(`daily:${day}`))
  const weights = categoryWeights(day, history)
  const usedIds = new Set<string>()
  const usedCats = new Set<Category>()
  const slots: DailySlot[] = []
  for (const kind of DAILY_LAYOUT) {
    const game = pickOne(rng, sorted, kind, usedIds, usedCats, weights)
    if (!game) continue
    usedIds.add(game.id)
    usedCats.add(game.category)
    slots.push({
      kind,
      gameId: game.id,
      seed: slotSeed(day, slots.length, game.id),
      swapped: false,
      done: false,
    })
  }
  return slots
}

/** Whether slot `index` may be swapped: not done, not swapped yet, and an alternative exists. */
export function canSwap(slots: readonly DailySlot[], index: number, games: readonly PickerGame[]): boolean {
  const slot = slots[index]
  if (!slot || slot.done || slot.swapped) return false
  const inUse = new Set(slots.map((s) => s.gameId))
  return games.some((g) => g.kind === slot.kind && !inUse.has(g.id))
}

/**
 * Returns the slots with `index` replaced by another game of the same kind,
 * or null if not allowed. Deterministic for (day, index, current slots, history).
 */
export function swapSlot(
  day: string,
  slots: readonly DailySlot[],
  index: number,
  games: readonly PickerGame[],
  history: readonly PickerRecord[],
): DailySlot[] | null {
  if (!canSwap(slots, index, games)) return null
  const sorted = [...games].sort((a, b) => a.id.localeCompare(b.id))
  const rng = createRng(hashString(`swap:${day}:${index}`))
  const others = slots.filter((_, i) => i !== index)
  const used = new Set(slots.map((s) => s.gameId))
  const usedCats = new Set(others.map((s) => games.find((g) => g.id === s.gameId)?.category).filter(Boolean) as Category[])
  // Also steer away from the category being swapped out.
  const current = games.find((g) => g.id === slots[index].gameId)
  if (current) usedCats.add(current.category)
  const game = pickOne(rng, sorted, slots[index].kind, used, usedCats, categoryWeights(day, history))
  if (!game) return null
  const next = slots.map((s) => ({ ...s }))
  next[index] = {
    kind: slots[index].kind,
    gameId: game.id,
    seed: slotSeed(day, index, game.id),
    swapped: true,
    done: false,
  }
  return next
}
