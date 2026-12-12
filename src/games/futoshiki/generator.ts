import type { Rng } from '../../lib/rng'

/**
 * Inequality Latin squares. An n x n grid takes 1..n once per row and column;
 * some neighbouring pairs carry a < or > sign that their digits must obey.
 *
 * A sign is stored as [a, b] meaning value(a) < value(b), with a and b
 * orthogonal neighbours.
 */
export interface FutoshikiPuzzle {
  level: number
  n: number
  /** n*n digits, 0 = empty. */
  givens: number[]
  solution: number[]
  /** [smaller, larger] cell pairs. */
  signs: [number, number][]
}

interface LevelConfig {
  n: number
  /** 1: singles and sign bounds. 2: adds hidden singles. */
  tier: number
  /** Clues (givens + signs) kept above the minimum, as a share of what digging removed last. */
  spare: number
}

/** 4x4 up to 7x7; the first levels keep spare clues so they stay quick. */
export const FUTOSHIKI_LEVELS: Record<number, LevelConfig> = {
  1: { n: 4, tier: 1, spare: 4 },
  2: { n: 5, tier: 1, spare: 4 },
  3: { n: 5, tier: 2, spare: 1 },
  4: { n: 6, tier: 2, spare: 3 },
  5: { n: 7, tier: 2, spare: 4 },
}

const POP = (m: number) => {
  let c = 0
  while (m) {
    m &= m - 1
    c++
  }
  return c
}
const LOW = (m: number) => 31 - Math.clz32(m & -m) // bit index of lowest set bit
const HIGH = (m: number) => 31 - Math.clz32(m)

export interface Shape {
  n: number
  lines: number[][]
  signs: [number, number][]
}

export function shapeOf(n: number, signs: [number, number][]): Shape {
  const lines: number[][] = []
  for (let r = 0; r < n; r++) lines.push(Array.from({ length: n }, (_, c) => r * n + c))
  for (let c = 0; c < n; c++) lines.push(Array.from({ length: n }, (_, r) => r * n + c))
  return { n, lines, signs }
}

/**
 * Logical propagation. Tier 1: a placed digit leaves its row and column; a
 * cell with one candidate is placed; a sign trims the smaller side below the
 * larger side's maximum and vice versa. Tier 2 adds hidden singles (a digit
 * with one home in a row or column). Returns false on a contradiction.
 */
export function propagate(shape: Shape, cand: number[], tier: number): boolean {
  const { n, lines, signs } = shape
  let changed = true
  while (changed) {
    changed = false
    for (const line of lines) {
      let placed = 0
      for (const c of line) {
        const m = cand[c]
        if (m === 0) return false
        if ((m & (m - 1)) === 0) {
          if (placed & m) return false
          placed |= m
        }
      }
      for (const c of line) {
        const m = cand[c]
        if ((m & (m - 1)) === 0) continue
        const nm = m & ~placed
        if (nm !== m) {
          if (!nm) return false
          cand[c] = nm
          changed = true
        }
      }
      if (tier >= 2) {
        for (let d = 0; d < n; d++) {
          const bit = 1 << d
          if (placed & bit) continue
          let where = -1
          let count = 0
          for (const c of line) if (cand[c] & bit) (count++, (where = c))
          if (count === 0) return false
          if (count === 1) {
            cand[where] = bit
            changed = true
          }
        }
      }
    }
    for (const [a, b] of signs) {
      // value(a) < value(b)
      const maxB = HIGH(cand[b])
      const minA = LOW(cand[a])
      const na = cand[a] & ((1 << maxB) - 1)
      const nb = cand[b] & ~((2 << minA) - 1)
      if (!na || !nb) return false
      if (na !== cand[a] || nb !== cand[b]) {
        cand[a] = na
        cand[b] = nb
        changed = true
      }
    }
  }
  return true
}

export function startCandidates(n: number, givens: number[]): number[] {
  const all = (1 << n) - 1
  return givens.map((g) => (g ? 1 << (g - 1) : all))
}

/** True if tier-limited logic alone fills the grid. */
export function logicSolves(shape: Shape, givens: number[], tier: number): boolean {
  const cand = startCandidates(shape.n, givens)
  return propagate(shape, cand, tier) && cand.every((m) => POP(m) === 1)
}

/** Solutions up to `limit` (full propagation plus branching). */
export function countFutoshiki(shape: Shape, givens: number[], limit = 2, order?: (d: number[]) => number[]): { count: number; first: number[] | null } {
  const out = { count: 0, first: null as number[] | null }
  const search = (cand: number[]) => {
    if (out.count >= limit) return
    if (!propagate(shape, cand, 2)) return
    let best = -1
    let bp = 99
    for (let i = 0; i < cand.length; i++) {
      const p = POP(cand[i])
      if (p > 1 && p < bp) (bp = p), (best = i)
    }
    if (best < 0) {
      out.count++
      if (!out.first) out.first = cand.map((m) => LOW(m) + 1)
      return
    }
    let digits: number[] = []
    for (let d = 0; d < shape.n; d++) if (cand[best] & (1 << d)) digits.push(d + 1)
    if (order) digits = order(digits)
    for (const d of digits) {
      const next = cand.slice()
      next[best] = 1 << (d - 1)
      search(next)
      if (out.count >= limit) return
    }
  }
  search(startCandidates(shape.n, givens))
  return out
}

function attempt(level: number, rng: Rng): FutoshikiPuzzle | null {
  const cfg = FUTOSHIKI_LEVELS[level]
  const n = cfg.n
  const latin = countFutoshiki(shapeOf(n, []), new Array(n * n).fill(0), 1, (d) => rng.shuffle(d)).first
  if (!latin) return null
  // Every possible clue, then dig.
  const allSigns: [number, number][] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c
      for (const j of [c < n - 1 ? i + 1 : -1, r < n - 1 ? i + n : -1]) {
        if (j < 0) continue
        allSigns.push(latin[i] < latin[j] ? [i, j] : [j, i])
      }
    }
  }
  type Clue = { kind: 'g'; cell: number } | { kind: 's'; sign: [number, number] }
  const clues: Clue[] = [
    ...Array.from({ length: n * n }, (_, cell) => ({ kind: 'g' as const, cell })),
    ...allSigns.map((sign) => ({ kind: 's' as const, sign })),
  ]
  const kept = new Set(clues)
  const build = () => {
    const givens = new Array(n * n).fill(0)
    const signs: [number, number][] = []
    for (const c of kept) {
      if (c.kind === 'g') givens[c.cell] = latin[c.cell]
      else signs.push(c.sign)
    }
    return { givens, signs }
  }
  // Givens go first so the puzzles lean on the signs.
  const order = [...rng.shuffle(clues.filter((c) => c.kind === 'g')), ...rng.shuffle(clues.filter((c) => c.kind === 's'))]
  const removed: Clue[] = []
  for (const clue of order) {
    kept.delete(clue)
    const { givens, signs } = build()
    if (logicSolves(shapeOf(n, signs), givens, cfg.tier)) removed.push(clue)
    else kept.add(clue)
  }
  // Put back a few removed clues on the gentler levels (the last ones removed were the most useful).
  for (let k = 0; k < cfg.spare && removed.length; k++) kept.add(removed.splice(rng.int(Math.max(0, removed.length - 8), removed.length - 1), 1)[0])

  const { givens, signs } = build()
  const shape = shapeOf(n, signs)
  if (!logicSolves(shape, givens, cfg.tier)) return null
  // Tier 2 levels must actually need tier 2 (hidden singles) at least once.
  if (cfg.tier === 2 && logicSolves(shape, givens, 1)) return null
  if (countFutoshiki(shape, givens, 2).count !== 1) return null
  // Keep the sign order stable and readable: by cell.
  signs.sort((x, y) => Math.min(...x) - Math.min(...y) || Math.max(...x) - Math.max(...y))
  return { level, n, givens, solution: latin, signs }
}

/** An inequality square with exactly one solution, reachable by the level's logic. */
export function generateFutoshiki(level: number, rng: Rng): FutoshikiPuzzle {
  const lv = Math.min(5, Math.max(1, Math.round(level)))
  for (let i = 0; i < 300; i++) {
    const p = attempt(lv, rng)
    if (p) return p
  }
  throw new Error('futoshiki: generation failed')
}
