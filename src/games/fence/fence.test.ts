import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import {
  cluesFor,
  countSolutions,
  deduce,
  generateLoop,
  geometry,
  hEdge,
  isValidLoop,
  LEVELS,
  makeRegion,
  regionToSolution,
  vEdge,
} from './engine'
import * as M from './model'

const SEEDS: Record<number, number> = { 1: 60, 2: 60, 3: 50, 4: 40, 5: 25 }

describe('fence engine', () => {
  it('builds consistent geometry', () => {
    const g = geometry(3, 4)
    expect(g.edges).toBe(4 * 4 + 3 * 5)
    expect(hEdge(g, 3, 3)).toBe(15)
    expect(vEdge(g, 0, 0)).toBe(16)
    // Cell (1,2): top, bottom, left, right.
    const c = 1 * 4 + 2
    expect(Array.from(g.cellEdges.slice(c * 4, c * 4 + 4))).toEqual([hEdge(g, 1, 2), hEdge(g, 2, 2), vEdge(g, 1, 2), vEdge(g, 1, 3)])
  })

  it('regions are hole-free with a single loop boundary', () => {
    for (let s = 0; s < 200; s++) {
      const rng = createRng(s)
      const size = rng.int(4, 10)
      const g = geometry(size, size)
      const inside = makeRegion(size, size, Math.round(size * size * 0.55), rng)
      const sol = regionToSolution(g, inside)
      const lines = Array.from(sol, Number)
      expect(isValidLoop(g, cluesFor(g, sol), lines)).toBe(true)
    }
  })

  it('rejects two loops and loose ends', () => {
    const g = geometry(3, 3)
    const box = (r: number, c: number) => [hEdge(g, r, c), hEdge(g, r + 1, c), vEdge(g, r, c), vEdge(g, r, c + 1)]
    const none = new Array(9).fill(-1)
    const lines = new Array(g.edges).fill(0)
    for (const e of [...box(0, 0), ...box(2, 2)]) lines[e] = 1
    expect(isValidLoop(g, none, lines)).toBe(false)
    const one = new Array(g.edges).fill(0)
    for (const e of box(0, 0)) one[e] = 1
    expect(isValidLoop(g, none, one)).toBe(true)
    one[hEdge(g, 3, 1)] = 1
    expect(isValidLoop(g, none, one)).toBe(false)
  })

  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: unique, solvable at its technique, numbers match the loop`, () => {
      const cfg = LEVELS[level]
      for (let s = 0; s < SEEDS[level]; s++) {
        const p = generateLoop(level, createRng(s * 7919 + level))
        expect(p.rows).toBe(cfg.size)
        expect(p.cols).toBe(cfg.size)
        const g = geometry(p.rows, p.cols)
        const full = cluesFor(g, p.solution)
        p.clues.forEach((k, i) => k >= 0 && expect(k).toBe(full[i]))
        const shown = p.clues.filter((k) => k >= 0).length
        expect(shown).toBeGreaterThanOrEqual(Math.ceil(cfg.minClueShare * cfg.size ** 2))
        expect(shown).toBeLessThan(cfg.size ** 2)
        expect(isValidLoop(g, p.clues, Array.from(p.solution, Number))).toBe(true)
        const d = deduce(g, p.clues, cfg.technique)
        expect(d.solved).toBe(true)
        expect(d.solution).toBe(p.solution)
        // Independent check by exhaustive search.
        expect(countSolutions(g, p.clues, 2, 2_000_000)).toBe(1)
      }
    }, 120_000)
  }

  it('higher levels need look-ahead', () => {
    for (const level of [3, 4, 5]) {
      let needed = 0
      for (let s = 0; s < 10; s++) {
        const p = generateLoop(level, createRng(s))
        if (!deduce(geometry(p.rows, p.cols), p.clues, 'basic').solved) needed++
      }
      expect(needed).toBeGreaterThanOrEqual(8)
    }
  })

  it('is deterministic and fast', () => {
    expect(generateLoop(3, createRng(5))).toEqual(generateLoop(3, createRng(5)))
    expect(generateLoop(5, createRng(5))).not.toEqual(generateLoop(5, createRng(6)))
    const t0 = performance.now()
    for (let s = 0; s < 10; s++) generateLoop(5, createRng(100 + s))
    expect((performance.now() - t0) / 10).toBeLessThan(250)
  })

  it('the counting solver finds more than one loop when numbers are missing', () => {
    const g = geometry(4, 4)
    expect(countSolutions(g, new Array(16).fill(-1), 2)).toBe(2)
  })
})

describe('fence model', () => {
  const puzzle = generateLoop(1, createRng(3))

  it('cycles marks, undoes and clears', () => {
    let s = M.newState(puzzle)
    s = M.setMark(M.beginStroke(s), 0, M.nextMark(s.marks[0]))
    expect(s.marks[0]).toBe(M.LINE)
    s = M.setMark(M.beginStroke(s), 0, M.nextMark(s.marks[0]))
    expect(s.marks[0]).toBe(M.CROSS)
    s = M.setMark(M.beginStroke(s), 0, M.nextMark(s.marks[0]))
    expect(s.marks[0]).toBe(M.EMPTY)
    s = M.undo(s)
    expect(s.marks[0]).toBe(M.CROSS)
    s = M.clear(s)
    expect(s.marks.every((m) => m === 0)).toBe(true)
    expect(M.undo(s).marks[0]).toBe(M.CROSS)
  })

  it('is solved by the solution and survives JSON', () => {
    let s = M.newState(puzzle)
    expect(M.isSolved(s)).toBe(false)
    for (let e = 0; e < puzzle.solution.length; e++) if (puzzle.solution[e] === '1') s = M.setMark(s, e, M.LINE)
    s = JSON.parse(JSON.stringify(s))
    expect(M.isFenceState(s)).toBe(true)
    expect(M.isSolved(s)).toBe(true)
  })

  it('counts mistakes only while Check is on', () => {
    const wrongEdge = puzzle.solution.indexOf('0')
    let s = M.newState(puzzle)
    s = M.setMark(s, wrongEdge, M.LINE)
    expect(s.mistakes).toBe(0)
    s = M.toggleCheck(s)
    expect(s.mistakes).toBe(1)
    const right = puzzle.solution.indexOf('1')
    s = M.setMark(s, right, M.CROSS)
    expect(s.mistakes).toBe(2)
    s = M.setMark(s, right, M.LINE)
    expect(s.mistakes).toBe(2)
  })

  it('scores mistakes and time', () => {
    expect(M.fenceScore(1, 0, 60_000)).toBe(1)
    expect(M.fenceScore(1, 1, 60_000)).toBeCloseTo(0.92)
    expect(M.fenceScore(1, 0, 6 * 60_000)).toBeCloseTo(0.75)
    expect(M.fenceScore(1, 0, 60 * 60_000)).toBeCloseTo(0.75)
    expect(M.fenceScore(5, 20, 0)).toBe(0)
  })
})
