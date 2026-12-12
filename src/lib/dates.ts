/** Local-calendar date helpers. A "day key" is `YYYY-MM-DD` in the device's local time zone. */

export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12) // noon avoids DST edge cases
}

/** The day key `days` days before `key` (negative goes forward). */
export function addDays(key: string, days: number): string {
  const date = parseDayKey(key)
  date.setDate(date.getDate() + days)
  return dayKey(date)
}

/** Whole days from `from` to `to` (to - from). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDayKey(to).getTime() - parseDayKey(from).getTime()) / 86_400_000)
}

/** True if `key` falls within the `days` days ending at `today` (today included). */
export function withinLastDays(key: string, today: string, days: number): boolean {
  const diff = daysBetween(key, today)
  return diff >= 0 && diff < days
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatMinutes(ms: number): string {
  const min = ms / 60000
  if (min < 1 && min > 0) return '<1 min'
  return `${Math.round(min)} min`
}
