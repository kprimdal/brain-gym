import { withinLastDays } from './dates'
import { CATEGORIES, type Category } from './types'
import type { PlayRecord } from './storage'

export function minutesByCategory(
  results: readonly PlayRecord[],
  today: string,
  days: number,
): Record<Category, number> {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>
  for (const r of results) {
    if (withinLastDays(r.day, today, days)) out[r.category] += r.durationMs / 60000
  }
  return out
}

export function daysPlayed(results: readonly PlayRecord[], today?: string, days?: number): number {
  const set = new Set<string>()
  for (const r of results) {
    if (today && days && !withinLastDays(r.day, today, days)) continue
    set.add(r.day)
  }
  return set.size
}
