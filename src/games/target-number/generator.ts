import type { Rng } from '../../lib/rng'
import { reachable, solve, type Step } from './solver'

export interface TargetConfig {
  /** How many small numbers (1..smallMax) and how many large ones. */
  small: number
  smallMax: number
  large: number
  largePool: readonly number[]
  /** Target range, inclusive. */
  min: number
  max: number
  /** The fewest operations that reach the target lie in minOps..maxOps. */
  minOps: number
  maxOps: number
  /** Targets per round and seconds per target. */
  rounds: number
  timeMs: number
  /** Misses up to this distance earn partial credit. */
  close: number
}

export const CONFIG: Record<number, TargetConfig> = {
  1: { small: 4, smallMax: 9, large: 0, largePool: [], min: 10, max: 40, minOps: 2, maxOps: 2, rounds: 3, timeMs: 40_000, close: 3 },
  2: { small: 4, smallMax: 10, large: 0, largePool: [], min: 30, max: 99, minOps: 2, maxOps: 3, rounds: 3, timeMs: 45_000, close: 5 },
  3: {
    small: 4,
    smallMax: 10,
    large: 1,
    largePool: [15, 20, 25],
    min: 60,
    max: 240,
    minOps: 3,
    maxOps: 3,
    rounds: 3,
    timeMs: 60_000,
    close: 8,
  },
  4: {
    small: 4,
    smallMax: 10,
    large: 1,
    largePool: [25, 50, 75, 100],
    min: 101,
    max: 500,
    minOps: 3,
    maxOps: 4,
    rounds: 2,
    timeMs: 75_000,
    close: 10,
  },
  5: {
    small: 4,
    smallMax: 10,
    large: 2,
    largePool: [25, 50, 75, 100],
    min: 101,
    max: 999,
    minOps: 4,
    maxOps: 5,
    rounds: 2,
    timeMs: 90_000,
    close: 10,
  },
}

export interface TargetPuzzle {
  numbers: number[]
  target: number
  /** Fewest operations that reach the target. */
  minOps: number
  /** One shortest solution, found by the solver. */
  solution: Step[]
}

function drawNumbers(cfg: TargetConfig, rng: Rng): number[] {
  const out: number[] = []
  const counts = new Map<number, number>()
  while (out.length < cfg.small) {
    const n = rng.int(1, cfg.smallMax)
    // At most two of a kind, and at most one 1 (a 1 makes things too easy).
    const c = counts.get(n) ?? 0
    if (c >= 2 || (n === 1 && c >= 1)) continue
    counts.set(n, c + 1)
    out.push(n)
  }
  const large = rng.shuffle(cfg.largePool).slice(0, cfg.large)
  return rng.shuffle([...out, ...large])
}

/**
 * One puzzle: draw numbers, list every reachable value with the fewest
 * operations it needs, and pick a target in range whose fewest operations
 * lie in minOps..maxOps. The solver then produces a shortest solution, which is the proof.
 */
export function makePuzzle(level: number, rng: Rng): TargetPuzzle {
  const cfg = CONFIG[level] ?? CONFIG[1]
  for (let attempt = 0; attempt < 200; attempt++) {
    const numbers = drawNumbers(cfg, rng)
    const best = reachable(numbers)
    const candidates: number[] = []
    for (const [v, ops] of best) {
      if (v >= cfg.min && v <= cfg.max && ops >= cfg.minOps && ops <= cfg.maxOps && !numbers.includes(v)) candidates.push(v)
    }
    if (candidates.length === 0) continue
    candidates.sort((a, b) => a - b)
    const target = rng.pick(candidates)
    const solution = solve(numbers, target)
    if (!solution) continue
    return { numbers, target, minOps: best.get(target)!, solution }
  }
  throw new Error(`target-number: no puzzle found for level ${level}`)
}

/** All targets for one round, never the same target twice. */
export function makeRound(level: number, rng: Rng): TargetPuzzle[] {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const out: TargetPuzzle[] = []
  while (out.length < cfg.rounds) {
    const p = makePuzzle(level, rng)
    if (!out.some((q) => q.target === p.target)) out.push(p)
  }
  return out
}

/** 1 for exact; up to 0.7 for a miss within `close`, falling to 0 just past it. */
export function targetScore(level: number, distance: number): number {
  const cfg = CONFIG[level] ?? CONFIG[1]
  if (distance === 0) return 1
  if (distance > cfg.close) return 0
  return 0.7 * (1 - (distance - 1) / cfg.close)
}

/** Mean over the round. Unplayed targets count as 0. */
export function roundScore(level: number, distances: readonly (number | null)[]): number {
  const cfg = CONFIG[level] ?? CONFIG[1]
  let total = 0
  for (const d of distances) total += d === null ? 0 : targetScore(level, d)
  return total / cfg.rounds
}

export function formatStep(s: Step): string {
  return `${s.a} ${s.op} ${s.b} = ${s.result}`
}
