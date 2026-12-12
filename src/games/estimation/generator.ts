import type { Rng } from '../../lib/rng'

/** An expression to estimate. `value` is exact (may be fractional). */
export interface Expr {
  text: string
  value: number
}

export type Question = { kind: 'value'; expr: Expr } | { kind: 'compare'; left: Expr; right: Expr }

export interface EstimationConfig {
  /** Relative error that still scores in full. */
  tolerance: number
  /** Seconds per question. */
  timeMs: number
  /** Compare questions: the two sides differ by this relative gap (min, max). */
  gap: [number, number]
  /** Which value makers are in play, by name. */
  makers: MakerName[]
}

export const QUESTIONS = 12
export const COMPARES = 3

type MakerName = 'mul' | 'div' | 'sum' | 'pct'

export const CONFIG: Record<number, EstimationConfig> = {
  1: { tolerance: 0.2, timeMs: 10_000, gap: [0.18, 0.35], makers: ['mul', 'div', 'sum', 'pct'] },
  2: { tolerance: 0.15, timeMs: 10_000, gap: [0.12, 0.22], makers: ['mul', 'div', 'sum', 'pct'] },
  3: { tolerance: 0.1, timeMs: 9_000, gap: [0.08, 0.14], makers: ['mul', 'div', 'sum', 'pct'] },
  4: { tolerance: 0.07, timeMs: 9_000, gap: [0.05, 0.09], makers: ['mul', 'div', 'sum', 'pct'] },
  5: { tolerance: 0.05, timeMs: 8_000, gap: [0.03, 0.06], makers: ['mul', 'div', 'sum', 'pct'] },
}

/** An integer in [min, max] that is not a multiple of 10, so it never rounds itself. */
function awkward(r: Rng, min: number, max: number): number {
  for (;;) {
    const n = r.int(min, max)
    if (n % 10 !== 0) return n
  }
}

const fmt = (n: number) => n.toLocaleString('en-US')

/** Operand sizes per level as [min, max] pairs. */
const MUL: Record<number, [number, number][][]> = {
  1: [
    [
      [23, 89],
      [13, 49],
    ],
  ],
  2: [
    [
      [31, 99],
      [23, 99],
    ],
    [
      [112, 499],
      [6, 9],
    ],
  ],
  3: [
    [
      [112, 899],
      [23, 99],
    ],
  ],
  4: [
    [
      [213, 999],
      [113, 899],
    ],
    [
      [1_120, 9_899],
      [23, 99],
    ],
  ],
  5: [
    [
      [1_120, 9_899],
      [113, 899],
    ],
    [
      [213, 999],
      [213, 999],
    ],
  ],
}
const DIV: Record<number, { dividend: [number, number]; divisor: [number, number] }> = {
  1: { dividend: [213, 899], divisor: [3, 9] },
  2: { dividend: [1_130, 8_990], divisor: [6, 19] },
  3: { dividend: [2_130, 9_890], divisor: [23, 89] },
  4: { dividend: [12_300, 98_900], divisor: [23, 99] },
  5: { dividend: [123_000, 989_000], divisor: [113, 899] },
}
const SUM: Record<number, { count: number; range: [number, number] }> = {
  1: { count: 4, range: [12, 98] },
  2: { count: 5, range: [12, 98] },
  3: { count: 5, range: [112, 989] },
  4: { count: 6, range: [112, 989] },
  5: { count: 6, range: [1_120, 9_890] },
}
/** Levels 1-2 use friendly percentages; from level 3 any awkward one from 11 to 89. */
const PCT: Record<number, { pcts?: number[]; base: [number, number] }> = {
  1: { pcts: [10, 20, 25, 50], base: [213, 989] },
  2: { pcts: [5, 15, 30, 40, 60, 75], base: [413, 4_890] },
  3: { base: [1_130, 9_890] },
  4: { base: [11_300, 98_900] },
  5: { base: [113_000, 989_000] },
}

const MAKERS: Record<MakerName, (level: number, r: Rng) => Expr> = {
  mul(level, r) {
    const [a, b] = r.pick(MUL[level])
    const x = awkward(r, a[0], a[1])
    const y = awkward(r, b[0], b[1])
    return { text: `${fmt(x)} × ${fmt(y)}`, value: x * y }
  },
  div(level, r) {
    const { dividend, divisor } = DIV[level]
    for (;;) {
      const d = awkward(r, divisor[0], divisor[1])
      const n = awkward(r, dividend[0], dividend[1])
      // Never a whole quotient: that would invite exact division.
      if (n % d !== 0) return { text: `${fmt(n)} ÷ ${fmt(d)}`, value: n / d }
    }
  },
  sum(level, r) {
    const { count, range } = SUM[level]
    const xs = Array.from({ length: count }, () => awkward(r, range[0], range[1]))
    return { text: xs.map(fmt).join(' + '), value: xs.reduce((s, x) => s + x, 0) }
  },
  pct(level, r) {
    const { pcts, base } = PCT[level]
    const p = pcts ? r.pick(pcts) : awkward(r, 11, 89)
    const b = awkward(r, base[0], base[1])
    return { text: `${p}% of ${fmt(b)}`, value: (p * b) / 100 }
  },
}

export function makeExpr(level: number, name: MakerName, r: Rng): Expr {
  return MAKERS[name](level, r)
}

/** An expression of the given kind whose value is close to `target`. */
function near(target: number, kind: 'mul' | 'pct' | 'div', r: Rng): Expr {
  if (kind === 'mul') {
    const y = awkward(r, 13, target > 20_000 ? 99 : 29)
    let x = Math.max(11, Math.round(target / y))
    if (x % 10 === 0) x += 1
    return { text: `${fmt(x)} × ${y}`, value: x * y }
  }
  if (kind === 'pct') {
    const p = awkward(r, 11, 89)
    let b = Math.max(11, Math.round((target * 100) / p))
    if (b % 10 === 0) b += 1
    return { text: `${p}% of ${fmt(b)}`, value: (p * b) / 100 }
  }
  const d = awkward(r, 13, 89)
  let n = Math.round(target * d)
  if (n % d === 0 || n % 10 === 0) n += 1
  if (n % d === 0) n += 1
  return { text: `${fmt(n)} ÷ ${d}`, value: n / d }
}

/**
 * A comparison: a value expression against a round number (levels 1-2) or
 * another kind of expression built to land near a chosen gap (3-5). The
 * relative gap always lies in the level's band.
 */
export function makeCompare(level: number, r: Rng): Question {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const [lo, hi] = cfg.gap
  for (;;) {
    const kind = r.pick(cfg.makers)
    const a = makeExpr(level, kind, r)
    const factor = 1 + (r.chance(0.5) ? 1 : -1) * (lo + r.next() * (hi - lo))
    const goal = a.value * factor
    let b: Expr
    if (level <= 2) {
      const mag = 10 ** Math.max(0, Math.floor(Math.log10(goal)) - 1)
      const round = Math.round(goal / mag) * mag
      b = { text: fmt(round), value: round }
    } else {
      const others = (['mul', 'pct', 'div'] as const).filter((k) => k !== kind)
      b = near(goal, r.pick(others), r)
    }
    const gap = Math.abs(a.value - b.value) / Math.min(a.value, b.value)
    if (gap >= lo && gap <= hi && b.text !== a.text) {
      return r.chance(0.5) ? { kind: 'compare', left: a, right: b } : { kind: 'compare', left: b, right: a }
    }
  }
}

/** The 12 questions of one round: three comparisons, the rest spread evenly across the makers. */
export function makeRound(level: number, rng: Rng): Question[] {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const kinds: (MakerName | 'compare')[] = []
  for (let i = 0; i < QUESTIONS - COMPARES; i++) kinds.push(cfg.makers[i % cfg.makers.length])
  for (let i = 0; i < COMPARES; i++) kinds.push('compare')
  let order = rng.shuffle(kinds)
  // No two comparisons back to back, and never open with one.
  for (let n = 0; n < 50 && (order[0] === 'compare' || order.some((k, i) => i > 0 && k === 'compare' && order[i - 1] === 'compare')); n++) {
    order = rng.shuffle(kinds)
  }
  return order.map((k) => (k === 'compare' ? makeCompare(level, rng) : { kind: 'value', expr: makeExpr(level, k, rng) }))
}

export function relativeError(guess: number, exact: number): number {
  return Math.abs(guess - exact) / Math.abs(exact)
}

/** 1 within the tolerance, falling linearly to 0 at three times the tolerance. */
export function valueScore(level: number, guess: number | null, exact: number): number {
  if (guess === null) return 0
  const tol = (CONFIG[level] ?? CONFIG[1]).tolerance
  // Rounded so that exactly-on-the-margin answers are not lost to floating point.
  const err = Math.round(relativeError(guess, exact) * 1e9) / 1e9
  if (err <= tol) return 1
  if (err >= 3 * tol - 1e-9) return 0
  return Math.max(0, 1 - (err - tol) / (2 * tol))
}

export function roundScore(scores: readonly number[]): number {
  let t = 0
  for (const s of scores) t += s
  return t / QUESTIONS
}

/** Exact value for display: whole numbers as is, others to one decimal. */
export function formatExact(n: number): string {
  if (Number.isInteger(n)) return fmt(n)
  return n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 1 : 0 })
}
