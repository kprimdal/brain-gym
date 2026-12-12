import type { Rng } from '../../lib/rng'

export interface NBackConfig {
  n: number
  /** Time from one square to the next. */
  intervalMs: number
  /** How long each square stays lit. */
  showMs: number
  trials: number
}

/** Level 1-3 raise n; level 4 keeps 3-back at a faster pace; level 5 is 4-back. */
export const CONFIG: Record<number, NBackConfig> = {
  1: { n: 1, intervalMs: 2500, showMs: 1000, trials: 25 },
  2: { n: 2, intervalMs: 2500, showMs: 1000, trials: 25 },
  3: { n: 3, intervalMs: 2500, showMs: 1000, trials: 25 },
  4: { n: 3, intervalMs: 1900, showMs: 750, trials: 25 },
  5: { n: 4, intervalMs: 2500, showMs: 1000, trials: 26 },
}

export const LEAD_IN_MS = 1500
export const TARGET_RATE = 0.3

export interface Sequence {
  /** Cell 0..8 lit on each trial. */
  positions: number[]
  /** True where positions[i] === positions[i - n]. */
  targets: boolean[]
}

/**
 * A sequence with exactly round(TARGET_RATE * (trials - n)) matches and no
 * accidental extra ones.
 */
export function makeSequence(n: number, trials: number, rng: Rng): Sequence {
  const scorable = trials - n
  const k = Math.round(TARGET_RATE * scorable)
  const targetIdx = new Set(rng.shuffle(Array.from({ length: scorable }, (_, i) => i + n)).slice(0, k))
  const positions: number[] = []
  const targets: boolean[] = []
  for (let i = 0; i < trials; i++) {
    if (i >= n && targetIdx.has(i)) {
      positions.push(positions[i - n])
      targets.push(true)
    } else {
      const avoid = i >= n ? positions[i - n] : -1
      // Also avoid repeating the previous square, which reads as a stutter.
      const prev = i > 0 ? positions[i - 1] : -1
      const options = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => c !== avoid && c !== prev)
      positions.push(rng.pick(options))
      targets.push(false)
    }
  }
  return { positions, targets }
}

export interface NBackTally {
  hits: number
  misses: number
  falseAlarms: number
  targets: number
}

export function tally(seq: Sequence, responded: ReadonlySet<number>): NBackTally {
  let hits = 0
  let falseAlarms = 0
  let targets = 0
  seq.targets.forEach((t, i) => {
    if (t) targets++
    if (responded.has(i)) t ? hits++ : falseAlarms++
  })
  return { hits, misses: targets - hits, falseAlarms, targets }
}

/** (hits - false alarms) / targets, clamped to 0..1. */
export function nbackScore(t: NBackTally): number {
  if (t.targets === 0) return 0
  return Math.max(0, Math.min(1, (t.hits - t.falseAlarms) / t.targets))
}
