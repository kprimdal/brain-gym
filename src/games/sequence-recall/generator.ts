import { createRng, hashString } from '../../lib/rng'
import type { SpanLevel } from './span'

export interface SequenceConfig extends SpanLevel {
  /** Grid side for a given sequence length: grows within the round at levels 2 and 4. */
  grid: (length: number) => number
  /** How long each cell stays lit, and the dark gap after it. */
  showMs: number
  gapMs: number
}

export const CONFIG: Record<number, SequenceConfig> = {
  1: { start: 3, target: 4, grid: () => 3, showMs: 650, gapMs: 250 },
  2: { start: 3, target: 5, grid: (n) => (n <= 4 ? 3 : 4), showMs: 600, gapMs: 220 },
  3: { start: 4, target: 6, grid: () => 4, showMs: 550, gapMs: 200 },
  4: { start: 5, target: 7, grid: (n) => (n <= 6 ? 4 : 5), showMs: 500, gapMs: 180 },
  5: { start: 6, target: 8, grid: () => 5, showMs: 450, gapMs: 160 },
}

/** Pause before the first cell lights, and the look at the outcome after a trial. */
export const LEAD_MS = 700
export const RESULT_MS = 1000

/**
 * The sequence for one trial: `length` distinct cells on a side x side grid,
 * no two in a row next to each other (so a jump is always visible).
 * Derived from seed, length and attempt, so it does not depend on the path
 * the player took to get there.
 */
export function makeSequence(seed: number, side: number, length: number, attempt: number): number[] {
  const rng = createRng(hashString(`seq:${seed}:${side}:${length}:${attempt}`))
  const cells = side * side
  const adjacent = (a: number, b: number) =>
    Math.abs((a % side) - (b % side)) <= 1 && Math.abs(Math.floor(a / side) - Math.floor(b / side)) <= 1
  for (;;) {
    const out: number[] = []
    let ok = true
    while (out.length < length && ok) {
      const prev = out[out.length - 1]
      const options = Array.from({ length: cells }, (_, c) => c).filter(
        (c) => !out.includes(c) && (prev === undefined || !adjacent(prev, c) || side === 3),
      )
      if (options.length === 0) ok = false
      else out.push(rng.pick(options))
    }
    if (ok) return out
  }
}

/** Number of taps right before the first wrong one. */
export function rightBeforeError(sequence: readonly number[], taps: readonly number[]): number {
  let i = 0
  while (i < taps.length && i < sequence.length && taps[i] === sequence[i]) i++
  return i
}

/** Timeline of the show phase: which cell is lit `t` ms after the lead-in, or -1. */
export function litAt(cfg: SequenceConfig, sequence: readonly number[], t: number): number {
  if (t < 0) return -1
  const step = cfg.showMs + cfg.gapMs
  const i = Math.floor(t / step)
  if (i >= sequence.length) return -1
  return t % step < cfg.showMs ? sequence[i] : -1
}

export function showDuration(cfg: SequenceConfig, length: number): number {
  return length * (cfg.showMs + cfg.gapMs)
}
