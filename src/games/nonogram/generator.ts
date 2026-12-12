import type { Rng } from '../../lib/rng'

/**
 * Picture logic. A grid of filled and empty cells; each row and column lists
 * the lengths of its runs of filled cells, in order.
 *
 * Cell states in the solver: UNKNOWN, FILLED, EMPTY.
 */
export const UNKNOWN = 0
export const FILLED = 1
export const EMPTY = 2

export interface NonogramPuzzle {
  level: number
  rows: number
  cols: number
  /** rows * cols chars, '1' filled, '0' empty. */
  solution: string
  rowClues: number[][]
  colClues: number[][]
}

interface LevelConfig {
  size: number
  /** Share of filled cells in the starting noise. */
  fill: number
  /** True: every step follows from one line at a time (no guessing). */
  lineSolvable: boolean
}

/** Grids grow from 5x5 to 15x15; levels 1 to 4 never need guessing. */
export const NONOGRAM_LEVELS: Record<number, LevelConfig> = {
  1: { size: 5, fill: 0.6, lineSolvable: true },
  2: { size: 8, fill: 0.55, lineSolvable: true },
  3: { size: 10, fill: 0.52, lineSolvable: true },
  4: { size: 12, fill: 0.5, lineSolvable: true },
  5: { size: 15, fill: 0.48, lineSolvable: false },
}

export function lineClue(cells: ArrayLike<number>): number[] {
  const out: number[] = []
  let run = 0
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === FILLED) run++
    else if (run) (out.push(run), (run = 0))
  }
  if (run) out.push(run)
  return out
}

export function cluesOf(grid: ArrayLike<number>, rows: number, cols: number): { rowClues: number[][]; colClues: number[][] } {
  const rowClues: number[][] = []
  const colClues: number[][] = []
  for (let r = 0; r < rows; r++) rowClues.push(lineClue(Array.from({ length: cols }, (_, c) => grid[r * cols + c])))
  for (let c = 0; c < cols; c++) colClues.push(lineClue(Array.from({ length: rows }, (_, r) => grid[r * cols + c])))
  return { rowClues, colClues }
}

/**
 * All that one line tells: for each cell, whether it can be filled and whether
 * it can be empty, given the clue and the cells already known. Returns the new
 * line (cells forced either way are set) or null when the line is impossible.
 */
export function solveLine(clue: number[], line: number[]): number[] | null {
  const n = line.length
  const k = clue.length
  // suf[i][j]: cells i..n-1 can hold blocks j..k-1.  pre[i][j]: cells 0..i-1 hold blocks 0..j-1 exactly.
  const suf: boolean[][] = Array.from({ length: n + 2 }, () => new Array(k + 1).fill(false))
  const pre: boolean[][] = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(false))
  const canEmpty = (i: number) => line[i] !== FILLED
  // noEmpty[a..b) quickly: prefix count of EMPTY cells.
  const emp = new Array(n + 1).fill(0)
  for (let i = 0; i < n; i++) emp[i + 1] = emp[i] + (line[i] === EMPTY ? 1 : 0)
  const fits = (s: number, len: number) => s >= 0 && s + len <= n && emp[s + len] - emp[s] === 0

  suf[n][k] = true
  suf[n + 1][k] = true
  for (let i = n - 1; i >= 0; i--) {
    for (let j = k; j >= 0; j--) {
      let ok = canEmpty(i) && suf[i + 1][j]
      if (!ok && j < k && fits(i, clue[j])) {
        const end = i + clue[j]
        ok = end === n ? j + 1 === k : canEmpty(end) && suf[end + 1][j + 1]
      }
      suf[i][j] = ok
    }
  }
  if (!suf[0][0]) return null

  pre[0][0] = true
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j <= k; j++) {
      let ok = canEmpty(i - 1) && pre[i - 1][j]
      if (!ok && j >= 1) {
        const len = clue[j - 1]
        const s = i - len
        if (fits(s, len)) ok = s === 0 ? j === 1 : canEmpty(s - 1) && pre[s - 1][j - 1]
      }
      pre[i][j] = ok
    }
  }

  const mayEmpty = new Array(n).fill(false)
  const mayFill = new Array(n).fill(false)
  for (let x = 0; x < n; x++) {
    if (!canEmpty(x)) continue
    for (let j = 0; j <= k; j++) {
      if (pre[x][j] && suf[x + 1][j]) {
        mayEmpty[x] = true
        break
      }
    }
  }
  // Mark every valid placement of block j at s.
  const diff = new Array(n + 1).fill(0)
  for (let j = 0; j < k; j++) {
    const len = clue[j]
    for (let s = 0; s + len <= n; s++) {
      if (!fits(s, len)) continue
      const left = s === 0 ? j === 0 : canEmpty(s - 1) && pre[s - 1][j]
      if (!left) continue
      const end = s + len
      const right = end === n ? j === k - 1 : canEmpty(end) && suf[end + 1][j + 1]
      if (!right) continue
      diff[s]++
      diff[end]--
    }
  }
  let acc = 0
  const out = line.slice()
  for (let x = 0; x < n; x++) {
    acc += diff[x]
    mayFill[x] = acc > 0
    if (!mayFill[x] && !mayEmpty[x]) return null
    if (mayFill[x] && !mayEmpty[x]) out[x] = FILLED
    else if (!mayFill[x] && mayEmpty[x]) out[x] = EMPTY
  }
  return out
}

/** Line-by-line deduction to a fixed point. Returns the grid (UNKNOWN where stuck) or null on a contradiction. */
export function lineSolve(rowClues: number[][], colClues: number[][], start?: number[]): number[] | null {
  const rows = rowClues.length
  const cols = colClues.length
  const g = start ? start.slice() : new Array(rows * cols).fill(UNKNOWN)
  const dirtyR = new Array(rows).fill(true)
  const dirtyC = new Array(cols).fill(true)
  let any = true
  while (any) {
    any = false
    for (let r = 0; r < rows; r++) {
      if (!dirtyR[r]) continue
      dirtyR[r] = false
      const line = g.slice(r * cols, r * cols + cols)
      const next = solveLine(rowClues[r], line)
      if (!next) return null
      for (let c = 0; c < cols; c++) {
        if (next[c] !== line[c]) {
          g[r * cols + c] = next[c]
          dirtyC[c] = true
          any = true
        }
      }
    }
    for (let c = 0; c < cols; c++) {
      if (!dirtyC[c]) continue
      dirtyC[c] = false
      const line = Array.from({ length: rows }, (_, r) => g[r * cols + c])
      const next = solveLine(colClues[c], line)
      if (!next) return null
      for (let r = 0; r < rows; r++) {
        if (next[r] !== line[r]) {
          g[r * cols + c] = next[r]
          dirtyR[r] = true
          any = true
        }
      }
    }
  }
  return g
}

/** Counts solutions up to `limit`: line deduction plus branching on an unknown cell. */
export function countNonogram(rowClues: number[][], colClues: number[][], limit = 2, maxNodes = 5000): { count: number; nodes: number; aborted: boolean } {
  const out = { count: 0, nodes: 0, aborted: false }
  const search = (start?: number[]) => {
    if (out.count >= limit || out.aborted) return
    if (++out.nodes > maxNodes) {
      out.aborted = true
      return
    }
    const g = lineSolve(rowClues, colClues, start)
    if (!g) return
    const u = g.indexOf(UNKNOWN)
    if (u < 0) {
      out.count++
      return
    }
    for (const v of [FILLED, EMPTY]) {
      const next = g.slice()
      next[u] = v
      search(next)
      if (out.count >= limit || out.aborted) return
    }
  }
  search()
  return out
}

/** Smooth random blobs, sometimes mirrored, so the pictures look made rather than noisy. */
function randomPicture(rng: Rng, size: number, fill: number): number[] {
  let g = Array.from({ length: size * size }, () => (rng.chance(fill) ? FILLED : EMPTY))
  const mirror = rng.chance(0.55)
  // One smoothing pass: blobs with some detail. More passes make every line a single run.
  {
    const next = g.slice()
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let on = 0
        let all = 0
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr
            const cc = c + dc
            if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue
            all++
            if (g[rr * size + cc] === FILLED) on++
          }
        }
        // Majority vote with a little noise, so edges stay irregular.
        next[r * size + c] = on / all > 0.5 + (rng.next() - 0.5) * 0.2 ? FILLED : EMPTY
      }
    }
    g = next
  }
  if (mirror) {
    for (let r = 0; r < size; r++) for (let c = 0; c < size / 2; c++) g[r * size + (size - 1 - c)] = g[r * size + c]
  }
  return g
}

function attempt(level: number, rng: Rng): NonogramPuzzle | null {
  const cfg = NONOGRAM_LEVELS[level]
  const n = cfg.size
  const g = randomPicture(rng, n, cfg.fill)
  for (let round = 0; round < n * 3; round++) {
    const filled = g.filter((v) => v === FILLED).length
    if (filled < n * n * 0.35 || filled > n * n * 0.68) return null
    const { rowClues, colClues } = cluesOf(g, n, n)
    // Solid lines give themselves away; allow one on the bigger grids.
    const solid = [...rowClues, ...colClues].filter((c) => c.length === 1 && c[0] === n).length
    if (solid > (n >= 8 ? 1 : 2)) return null
    // No blank lines: they give nothing to work with and look unfinished.
    if (rowClues.some((c) => c.length === 0) || colClues.some((c) => c.length === 0)) {
      const blank = [...rowClues.map((c, r) => (c.length ? -1 : r * n + rng.int(0, n - 1))), ...colClues.map((c, k) => (c.length ? -1 : rng.int(0, n - 1) * n + k))].filter((i) => i >= 0)
      g[rng.pick(blank)] = FILLED
      continue
    }
    const solved = lineSolve(rowClues, colClues)
    if (!solved) return null
    const stuck = solved.map((v, i) => (v === UNKNOWN ? i : -1)).filter((i) => i >= 0)
    if (stuck.length === 0 || (!cfg.lineSolvable && countNonogram(rowClues, colClues, 2, 3000).count === 1)) {
      const res = countNonogram(rowClues, colClues, 2, 5000)
      if (res.aborted || res.count !== 1) return null
      return { level, rows: n, cols: n, solution: g.map((v) => (v === FILLED ? '1' : '0')).join(''), rowClues, colClues }
    }
    // Flip a cell the lines could not decide; this usually breaks the ambiguity.
    const i = rng.pick(stuck)
    g[i] = g[i] === FILLED ? EMPTY : FILLED
  }
  return null
}

/** A picture with exactly one solution; levels 1 to 4 can be solved one line at a time. */
export function generateNonogram(level: number, rng: Rng): NonogramPuzzle {
  const lv = Math.min(5, Math.max(1, Math.round(level)))
  for (let i = 0; i < 300; i++) {
    const p = attempt(lv, rng)
    if (p) return p
  }
  throw new Error('nonogram: generation failed')
}
