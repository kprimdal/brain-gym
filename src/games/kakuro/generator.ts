import type { Rng } from '../../lib/rng'
import { propagateOnly, solveSums, type SumGroup, type SumModel } from '../killer-sudoku/sumsolver'

/**
 * Cross sums. A square grid of `size` x `size`; the first row and column are
 * always clue blocks. White cells take 1..9; every horizontal and vertical run
 * of white cells has distinct digits adding up to the clue at its start.
 */
export interface KakuroPuzzle {
  level: number
  size: number
  /** Per cell: 0 = block, otherwise the solution digit. */
  solution: number[]
  /** Per cell: [down, across] clue for blocks that start a run (0 = none). */
  clues: [number, number][]
}

export interface Run {
  cells: number[]
  sum: number
  /** The block holding the clue. */
  clue: number
  dir: 'across' | 'down'
}

interface LevelConfig {
  size: number
  maxRun: number
  /** Target share of white cells inside the border. */
  density: number
  /** Most search nodes the solver may need (1 = propagation alone). */
  maxNodes: number
}

/** Bigger grids and longer runs as the level rises; levels 1 to 3 never need trial and error. */
export const KAKURO_LEVELS: Record<number, LevelConfig> = {
  1: { size: 6, maxRun: 4, density: 0.72, maxNodes: 1 },
  2: { size: 7, maxRun: 4, density: 0.7, maxNodes: 1 },
  3: { size: 8, maxRun: 5, density: 0.68, maxNodes: 1 },
  4: { size: 9, maxRun: 6, density: 0.66, maxNodes: 12 },
  5: { size: 10, maxRun: 7, density: 0.64, maxNodes: 30 },
}

/** Maximal runs of white cells (length >= 1) in rows and columns. */
export function findRuns(size: number, white: ArrayLike<boolean | number>): { across: number[][]; down: number[][] } {
  const across: number[][] = []
  const down: number[][] = []
  for (let r = 0; r < size; r++) {
    let cur: number[] = []
    for (let c = 0; c <= size; c++) {
      const i = r * size + c
      if (c < size && white[i]) cur.push(i)
      else if (cur.length) (across.push(cur), (cur = []))
    }
  }
  for (let c = 0; c < size; c++) {
    let cur: number[] = []
    for (let r = 0; r <= size; r++) {
      const i = r * size + c
      if (r < size && white[i]) cur.push(i)
      else if (cur.length) (down.push(cur), (cur = []))
    }
  }
  return { across, down }
}

/** All runs with their sums and clue cells. */
export function runsOf(p: Pick<KakuroPuzzle, 'size' | 'solution'>): Run[] {
  const { across, down } = findRuns(p.size, p.solution)
  const sum = (cells: number[]) => cells.reduce((t, i) => t + p.solution[i], 0)
  return [
    ...across.map((cells) => ({ cells, sum: sum(cells), clue: cells[0] - 1, dir: 'across' as const })),
    ...down.map((cells) => ({ cells, sum: sum(cells), clue: cells[0] - p.size, dir: 'down' as const })),
  ]
}

function layoutOk(size: number, white: boolean[], maxRun: number): 'ok' | 'short' | 'long' {
  const { across, down } = findRuns(size, white)
  let long = false
  for (const run of [...across, ...down]) {
    if (run.length === 1) return 'short'
    if (run.length > maxRun) long = true
  }
  return long ? 'long' : 'ok'
}

function connected(size: number, white: boolean[]): boolean {
  const start = white.findIndex(Boolean)
  if (start < 0) return false
  const seen = new Uint8Array(size * size)
  const stack = [start]
  seen[start] = 1
  let n = 1
  while (stack.length) {
    const i = stack.pop()!
    const r = Math.floor(i / size)
    const c = i % size
    for (const j of [r > 0 ? i - size : -1, r < size - 1 ? i + size : -1, c > 0 ? i - 1 : -1, c < size - 1 ? i + 1 : -1]) {
      if (j >= 0 && white[j] && !seen[j]) {
        seen[j] = 1
        n++
        stack.push(j)
      }
    }
  }
  return n === white.filter(Boolean).length
}

/** Blocks cell i (and its 180-degree partner), then blocks any run left at length 1, repeatedly. */
function blockCascade(size: number, white: boolean[], cells: number[]): boolean[] {
  const w = white.slice()
  for (const i of cells) w[i] = false
  for (;;) {
    const { across, down } = findRuns(size, w)
    const singles = [...across, ...down].filter((r) => r.length === 1).map((r) => r[0])
    if (singles.length === 0) return w
    for (const i of singles) w[i] = false
  }
}

export function makeLayout(rng: Rng, cfg: LevelConfig): boolean[] | null {
  const { size, maxRun, density } = cfg
  const inner = (size - 1) * (size - 1)
  let white = Array.from({ length: size * size }, (_, i) => i >= size && i % size !== 0)
  const mirror = (i: number) => {
    const r = Math.floor(i / size)
    const c = i % size
    return (size - r) * size + (size - c) // 180-degree turn inside the inner square (1..size-1)
  }
  const tryBlock = (i: number): boolean => {
    const next = blockCascade(size, white, [i, mirror(i)])
    if (!connected(size, next)) return false
    if (next.filter(Boolean).length < inner * (density - 0.12)) return false
    white = next
    return true
  }
  // Break runs that are too long.
  for (let guard = 0; guard < 400; guard++) {
    const { across, down } = findRuns(size, white)
    const long = [...across, ...down].filter((r) => r.length > maxRun)
    if (long.length === 0) break
    const run = rng.pick(long)
    // Cutting away from the ends keeps both pieces usable; any cell will do if that fails.
    const middle = rng.shuffle(run.slice(2, run.length - 2))
    const rest = rng.shuffle(run.filter((i) => !middle.includes(i)))
    if (![...middle, ...rest].some((i) => tryBlock(i))) return null
    if (guard === 399) return null
  }
  // Thin to the target density.
  const target = inner * density
  const order = rng.shuffle(white.map((w, i) => (w ? i : -1)).filter((i) => i >= 0))
  for (const i of order) {
    if (white.filter(Boolean).length <= target) break
    if (white[i]) tryBlock(i)
  }
  return layoutOk(size, white, maxRun) === 'ok' && connected(size, white) ? white : null
}

export function kakuroModel(size: number, white: ArrayLike<boolean | number>, solution?: number[]): SumModel {
  const { across, down } = findRuns(size, white)
  const sum = (cells: number[]) => (solution ? cells.reduce((t, i) => t + solution[i], 0) : 0)
  const groups: SumGroup[] = [...across, ...down].map((cells) => ({ cells, sum: sum(cells) }))
  return { cellCount: size * size, groups }
}

const BLOCK_INIT = (white: ArrayLike<boolean | number>) => Array.from(white, (w) => (w ? 0x1ff : 1)) // blocks pinned to "1", never in a group

/** Unique solution check for a finished puzzle. */
export function analyseKakuro(p: KakuroPuzzle, maxNodes = 20000) {
  const model = kakuroModel(p.size, p.solution, p.solution)
  return solveSums(model, { limit: 2, init: BLOCK_INIT(p.solution), maxNodes })
}

interface Eval {
  /** White cells propagation alone leaves open. */
  open: number[]
  /** Cells to work on next; empty when the puzzle is accepted. */
  trouble: number[]
}

function evaluate(size: number, white: boolean[], digits: number[], maxNodes: number): Eval | null {
  const model = kakuroModel(size, white, digits)
  const init = BLOCK_INIT(white)
  const prop = propagateOnly(model, init)
  if (!prop) return null
  const open: number[] = []
  for (let i = 0; i < size * size; i++) if (white[i] && prop[i] & (prop[i] - 1)) open.push(i)
  if (open.length === 0 || maxNodes <= 1) return { open, trouble: open }
  const res = solveSums(model, { limit: 2, init, maxNodes: maxNodes + 1 })
  if (!res.aborted && res.count === 1) return { open, trouble: [] }
  const differ = res.count >= 2 ? open.filter((i) => res.solutions[0][i] !== res.solutions[1][i]) : []
  return { open, trouble: differ.length ? differ : open }
}

/** Digits near 1 and 9 first (sums with few combinations), with some randomness. */
function extremeFirst(rng: Rng) {
  return (digits: number[]) =>
    digits
      .map((d) => ({ d, k: Math.abs(d - 5) + rng.next() * 3 }))
      .sort((a, b) => b.k - a.k)
      .map((x) => x.d)
}

function attempt(level: number, rng: Rng): KakuroPuzzle | null {
  const cfg = KAKURO_LEVELS[level]
  const { size } = cfg
  const layout = makeLayout(rng, cfg)
  if (!layout) return null
  let white: boolean[] = layout
  const inner = (size - 1) * (size - 1)

  // Fill (all or part of) the grid so digits differ along every run, keeping `keep` cells as they are.
  const fill = (w: boolean[], digits: number[] | null, keep: (i: number) => boolean) => {
    const init = Array.from(w, (on, i) => (!on ? 1 : digits && keep(i) ? 1 << (digits[i] - 1) : 0x1ff))
    const res = solveSums(kakuroModel(size, w), { limit: 1, init, order: extremeFirst(rng), maxNodes: 3000 })
    return res.count ? res.solutions[0].map((d, i) => (w[i] ? d : 0)) : null
  }
  let digits = fill(white, null, () => false)
  if (!digits) return null
  let ev = evaluate(size, white, digits, cfg.maxNodes)
  if (!ev) return null

  for (let round = 0; round < 80 && ev.trouble.length; round++) {
    const cell = rng.pick(ev.trouble)
    let nextWhite: boolean[] = white
    let nextDigits: number[] | null = digits
    if (rng.chance(0.25)) {
      // Block the cell (cleaning up any run left at length 1).
      nextWhite = blockCascade(size, white, [cell])
      if (!connected(size, nextWhite) || nextWhite.filter(Boolean).length < inner * (cfg.density - 0.14)) continue
      nextDigits = digits.map((d, i) => (nextWhite[i] ? d : 0))
    } else {
      // Refill the runs through the cell, and the runs crossing those.
      const runs = kakuroModel(size, white).groups.map((g) => g.cells)
      const near = new Set<number>()
      for (const r of runs) if (r.includes(cell)) r.forEach((i) => near.add(i))
      const region = new Set<number>(near)
      for (const r of runs) if (r.some((i) => near.has(i)) && rng.chance(0.5)) r.forEach((i) => region.add(i))
      nextDigits = fill(white, digits, (i) => !region.has(i))
      if (!nextDigits) continue
    }
    const nextEv = evaluate(size, nextWhite, nextDigits, cfg.maxNodes)
    if (!nextEv) continue
    if (nextEv.open.length <= ev.open.length || nextEv.trouble.length === 0 || rng.chance(0.1)) {
      white = nextWhite
      digits = nextDigits
      ev = nextEv
    }
  }
  if (ev.trouble.length) return null

  const p: KakuroPuzzle = { level, size, solution: digits, clues: Array.from({ length: size * size }, () => [0, 0] as [number, number]) }
  const res = analyseKakuro(p, Math.max(2, cfg.maxNodes + 1))
  if (res.aborted || res.count !== 1) return null
  for (const run of runsOf(p)) p.clues[run.clue][run.dir === 'down' ? 0 : 1] = run.sum
  return p
}

/** A cross-sums puzzle with exactly one solution, checked by the solver. */
export function generateKakuro(level: number, rng: Rng): KakuroPuzzle {
  const lv = Math.min(5, Math.max(1, Math.round(level)))
  for (let i = 0; i < 300; i++) {
    const p = attempt(lv, rng)
    if (p) return p
  }
  throw new Error('kakuro: generation failed')
}
