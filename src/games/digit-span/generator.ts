import { createRng, hashString } from '../../lib/rng'
import type { SpanLevel } from './span'

export interface DigitConfig extends SpanLevel {
  /** How long each digit shows, and the blank after it. */
  showMs: number
  gapMs: number
}

export const CONFIG: Record<number, DigitConfig> = {
  1: { start: 3, target: 4, showMs: 850, gapMs: 250 },
  2: { start: 3, target: 5, showMs: 800, gapMs: 250 },
  3: { start: 4, target: 6, showMs: 750, gapMs: 200 },
  4: { start: 5, target: 7, showMs: 650, gapMs: 200 },
  5: { start: 6, target: 8, showMs: 600, gapMs: 150 },
}

export const LEAD_MS = 800
export const RESULT_MS = 1500

/**
 * Digits for one trial. No digit within two places of itself, and no run of
 * three counting up or down (4 5 6), which would chunk too easily.
 * Derived from seed, length and attempt, so it does not depend on the path.
 */
export function makeDigits(seed: number, length: number, attempt: number): number[] {
  const rng = createRng(hashString(`digits:${seed}:${length}:${attempt}`))
  const out: number[] = []
  while (out.length < length) {
    const n = out.length
    const options = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => {
      if (n >= 1 && out[n - 1] === d) return false
      if (n >= 2 && out[n - 2] === d) return false
      if (n >= 2) {
        const a = out[n - 2]
        const b = out[n - 1]
        if (b - a === d - b && Math.abs(b - a) === 1) return false
      }
      return true
    })
    out.push(rng.pick(options))
  }
  return out
}

/** Digits right from the start of the entry before the first wrong one, against the reversed sequence. */
export function rightBeforeError(digits: readonly number[], entry: readonly number[]): number {
  const want = digits.slice().reverse()
  let i = 0
  while (i < entry.length && i < want.length && entry[i] === want[i]) i++
  return i
}

/** Index of the digit shown `t` ms after the lead-in, or -1 during a gap / after the end. */
export function shownAt(cfg: DigitConfig, length: number, t: number): number {
  if (t < 0) return -1
  const step = cfg.showMs + cfg.gapMs
  const i = Math.floor(t / step)
  if (i >= length) return -1
  return t % step < cfg.showMs ? i : -1
}

export function showDuration(cfg: DigitConfig, length: number): number {
  return length * (cfg.showMs + cfg.gapMs)
}
