import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { cluesOf, countNonogram, EMPTY, FILLED, generateNonogram, lineClue, lineSolve, NONOGRAM_LEVELS, solveLine, UNKNOWN } from './generator'
import * as M from './model'

const SEEDS_PER_LEVEL = 40

/** Independent count: enumerate each row's patterns, check columns at the end (small grids only). */
function bruteCount(rowClues: number[][], colClues: number[][]): number {
  const cols = colClues.length
  const patterns = rowClues.map((clue) => {
    const out: number[][] = []
    for (let m = 0; m < 1 << cols; m++) {
      const line = Array.from({ length: cols }, (_, c) => (m & (1 << c) ? FILLED : EMPTY))
      const got = lineClue(line)
      if (got.length === clue.length && got.every((v, i) => v === clue[i])) out.push(line)
    }
    return out
  })
  let count = 0
  const grid: number[][] = []
  const rec = (r: number) => {
    if (count >= 2) return
    if (r === rowClues.length) {
      const ok = colClues.every((clue, c) => {
        const got = lineClue(grid.map((row) => row[c]))
        return got.length === clue.length && got.every((v, i) => v === clue[i])
      })
      if (ok) count++
      return
    }
    for (const p of patterns[r]) {
      grid[r] = p
      rec(r + 1)
    }
  }
  rec(0)
  return count
}

describe('line solver', () => {
  it('finds the overlap of a long block', () => {
    expect(solveLine([4], new Array(5).fill(UNKNOWN))).toEqual([UNKNOWN, FILLED, FILLED, FILLED, UNKNOWN])
    expect(solveLine([2, 2], new Array(5).fill(UNKNOWN))).toEqual([FILLED, FILLED, EMPTY, FILLED, FILLED])
    expect(solveLine([], new Array(3).fill(UNKNOWN))).toEqual([EMPTY, EMPTY, EMPTY])
  })

  it('uses what is known and rejects the impossible', () => {
    expect(solveLine([1], [UNKNOWN, FILLED, UNKNOWN])).toEqual([EMPTY, FILLED, EMPTY])
    expect(solveLine([3], [UNKNOWN, EMPTY, UNKNOWN, UNKNOWN, UNKNOWN])).toEqual([EMPTY, EMPTY, FILLED, FILLED, FILLED])
    expect(solveLine([2], [FILLED, EMPTY, FILLED])).toBeNull()
  })

  it('agrees with brute force on random lines', () => {
    const rng = createRng(77)
    for (let t = 0; t < 400; t++) {
      const n = rng.int(1, 9)
      const truth = Array.from({ length: n }, () => (rng.chance(0.5) ? FILLED : EMPTY))
      const clue = lineClue(truth)
      const line = truth.map((v) => (rng.chance(0.35) ? v : UNKNOWN))
      const got = solveLine(clue, line)!
      // Brute force: every completion consistent with the known cells and the clue.
      const fits: number[][] = []
      for (let m = 0; m < 1 << n; m++) {
        const cand = Array.from({ length: n }, (_, i) => (m & (1 << i) ? FILLED : EMPTY))
        if (cand.some((v, i) => line[i] !== UNKNOWN && line[i] !== v)) continue
        const c = lineClue(cand)
        if (c.length === clue.length && c.every((v, i) => v === clue[i])) fits.push(cand)
      }
      for (let i = 0; i < n; i++) {
        const vals = new Set(fits.map((f) => f[i]))
        expect(got[i]).toBe(vals.size === 1 ? [...vals][0] : UNKNOWN)
      }
    }
  })
})

describe('picture logic generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: clues match, one solution${NONOGRAM_LEVELS[level].lineSolvable ? ', line by line' : ''} (${SEEDS_PER_LEVEL} seeds)`, () => {
      const cfg = NONOGRAM_LEVELS[level]
      for (let k = 1; k <= SEEDS_PER_LEVEL; k++) {
        const p = generateNonogram(level, createRng(k * 15485863 + level))
        expect(p.rows).toBe(cfg.size)
        expect(p.cols).toBe(cfg.size)
        const grid = [...p.solution].map((ch) => (ch === '1' ? FILLED : EMPTY))
        expect(cluesOf(grid, p.rows, p.cols)).toEqual({ rowClues: p.rowClues, colClues: p.colClues })
        expect(p.rowClues.every((c) => c.length > 0) && p.colClues.every((c) => c.length > 0)).toBe(true)
        const density = grid.filter((v) => v === FILLED).length / grid.length
        expect(density).toBeGreaterThan(0.3)
        expect(density).toBeLessThan(0.7)
        if (cfg.lineSolvable) {
          // Line-by-line deduction finishes it, which also proves the solution is unique.
          expect(lineSolve(p.rowClues, p.colClues)).toEqual(grid)
        }
        const res = countNonogram(p.rowClues, p.colClues, 2, 20000)
        expect(res.aborted).toBe(false)
        expect(res.count).toBe(1)
        if (cfg.size <= 5 || (cfg.size <= 8 && k <= 10)) expect(bruteCount(p.rowClues, p.colClues)).toBe(1)
      }
    }, 120_000)
  }

  it('is deterministic per seed', () => {
    expect(generateNonogram(4, createRng(8))).toEqual(generateNonogram(4, createRng(8)))
    expect(generateNonogram(4, createRng(8)).solution).not.toBe(generateNonogram(4, createRng(9)).solution)
  })

  it('generates quickly', () => {
    const t = performance.now()
    for (let k = 0; k < 20; k++) generateNonogram(5, createRng(k + 300))
    expect((performance.now() - t) / 20).toBeLessThan(300)
  })
})

describe('picture logic model', () => {
  const p = generateNonogram(2, createRng(21))
  const on = [...p.solution].findIndex((c) => c === '1')
  const off = [...p.solution].findIndex((c) => c === '0')

  it('fills with a tap, clears by starting on a filled cell, and undoes', () => {
    let s = M.newState(p)
    s = M.applyStroke(s, M.strokeFor(s, on), [on])
    expect(s.cells[on]).toBe(M.FILLED)
    const clear = M.strokeFor(s, on)
    expect(clear.set).toBe(M.UNKNOWN)
    s = M.applyStroke(s, clear, [on])
    expect(s.cells[on]).toBe(M.UNKNOWN)
    s = M.undo(s)
    expect(s.cells[on]).toBe(M.FILLED)
    expect(M.isNonogramState(JSON.parse(JSON.stringify(s)))).toBe(true)
  })

  it('drags in a straight line and a stroke is one undo step', () => {
    expect(M.strokeCells(8, 0, 3)).toEqual([0, 1, 2, 3])
    expect(M.strokeCells(8, 3, 0)).toEqual([3, 2, 1, 0])
    expect(M.strokeCells(8, 1, 1 + 8 * 3 + 1)).toEqual([1, 9, 17, 25]) // locks to the column
    let s = M.newState(p)
    s = M.applyStroke(s, M.strokeFor(s, 0), M.strokeCells(8, 0, 4))
    expect(s.cells.slice(0, 5).every((v) => v === M.FILLED)).toBe(true)
    expect(s.history.length).toBe(1)
    expect(M.undo(s).cells.slice(0, 5).every((v) => v === M.UNKNOWN)).toBe(true)
  })

  it('crosses without overwriting fills along the way', () => {
    let s = M.newState(p)
    s = M.applyStroke(s, M.strokeFor(s, 1), [1])
    s = M.setMode(s, 'cross')
    s = M.applyStroke(s, M.strokeFor(s, 0), M.strokeCells(8, 0, 3))
    expect(s.cells.slice(0, 4)).toEqual([M.EMPTY, M.FILLED, M.EMPTY, M.EMPTY])
  })

  it('counts mistakes only with Check on, and solves on the right picture', () => {
    let s = M.newState(p)
    s = M.applyStroke(s, M.strokeFor(s, off), [off])
    expect(s.mistakes).toBe(0)
    s = M.toggleMistakes(s)
    expect(s.mistakes).toBe(1)
    s = M.undo(s)
    for (let i = 0; i < s.cells.length; i++) if (p.solution[i] === '1') s = M.applyStroke(s, M.strokeFor(s, i), [i])
    expect(M.isSolved(s)).toBe(true)
    expect(M.lineDone(s, 'row', 0)).toBe(true)
  })

  it('keeps the zoom window inside the grid', () => {
    const big = M.newState(generateNonogram(5, createRng(2)))
    expect(M.windowSize(15)).toBe(8)
    expect(M.setView(big, 99, -3).view).toEqual([7, 0])
  })

  it('scores on a staircase-friendly curve', () => {
    const s = { ...M.newState(p), level: 3 }
    const target = M.TARGET_MINUTES[3] * 60000
    expect(M.score(s, target * 0.5)).toBe(1)
    expect(M.score(s, target)).toBeCloseTo(0.85)
    expect(M.score(s, target * 2)).toBeCloseTo(0.5)
    expect(M.score({ ...s, mistakes: 40 }, target)).toBe(0.1)
  })
})
