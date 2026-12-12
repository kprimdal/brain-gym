import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { countSolutions, gradePuzzle, parseGrid, UNITS } from './engine'
import { generateSudoku, LEVEL_CONFIG } from './generator'
import * as M from './model'

const SEEDS_PER_LEVEL = 25

function isValidSolution(grid: number[]): boolean {
  return UNITS.every((u) => new Set(u.map((i) => grid[i])).size === 9 && u.every((i) => grid[i] >= 1 && grid[i] <= 9))
}

describe('sudoku engine', () => {
  const known = '530070000600195000098000060800060003400803001700020006060000280000419005000080079'

  it('counts one solution for a proper puzzle and stops at two otherwise', () => {
    expect(countSolutions(parseGrid(known))).toBe(1)
    expect(countSolutions(new Array(81).fill(0))).toBe(2)
    const broken = parseGrid(known)
    broken[1] = 5 // duplicate 5 in row 1
    expect(countSolutions(broken)).toBe(0)
  })

  it('solves an easy puzzle with singles only', () => {
    const g = gradePuzzle(parseGrid(known), 1)
    expect(g.solved).toBe(true)
    expect(g.tier).toBe(1)
    expect(isValidSolution(g.grid)).toBe(true)
  })

  it('reports unsolved rather than guessing when techniques run out', () => {
    // A minimal puzzle known to need techniques beyond tier 5 (chains).
    const hard = '800000000003600000070090200050007000000045700000100030001000068008500010090000400'
    expect(countSolutions(parseGrid(hard))).toBe(1)
    expect(gradePuzzle(parseGrid(hard)).solved).toBe(false)
  })
})

describe('sudoku generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: unique, graded exactly ${level}, consistent (${SEEDS_PER_LEVEL} seeds)`, () => {
      for (let s = 1; s <= SEEDS_PER_LEVEL; s++) {
        const seed = s * 1009 + level
        const p = generateSudoku(level, createRng(seed))
        const givens = parseGrid(p.givens)
        const solution = parseGrid(p.solution)
        expect(isValidSolution(solution)).toBe(true)
        givens.forEach((v, i) => v && expect(v).toBe(solution[i]))
        expect(countSolutions(givens)).toBe(1)
        expect(p.tier).toBe(level)
        expect(p.clues).toBeGreaterThanOrEqual(LEVEL_CONFIG[level].minClues)
        // Needs the level's techniques, and they are enough.
        const full = gradePuzzle(givens, level)
        expect(full.solved).toBe(true)
        expect(full.grid.join('')).toBe(p.solution)
        if (level > 1) expect(gradePuzzle(givens, level - 1).solved).toBe(false)
      }
    }, 60_000)
  }

  it('is deterministic per seed', () => {
    expect(generateSudoku(3, createRng(77))).toEqual(generateSudoku(3, createRng(77)))
    expect(generateSudoku(3, createRng(77)).givens).not.toBe(generateSudoku(3, createRng(78)).givens)
  })

  it('generates quickly (well under a second per puzzle here)', () => {
    const t = performance.now()
    for (let s = 0; s < 10; s++) generateSudoku(5, createRng(s))
    expect((performance.now() - t) / 10).toBeLessThan(500)
  })
})

describe('sudoku model', () => {
  const p = generateSudoku(1, createRng(1))
  const empty = [...p.givens].findIndex((c) => c === '0')
  const right = Number(p.solution[empty])
  const wrongDigit = (right % 9) + 1

  it('places digits, ignores givens, clears peer notes, and undoes', () => {
    let s = M.newState(p)
    const given = [...p.givens].findIndex((c) => c !== '0')
    expect(M.input(s, given, 5)).toBe(s)
    // Put a note of `right` in a peer cell first.
    const peer = [...p.givens].findIndex((c, i) => c === '0' && i !== empty && Math.floor(i / 9) === Math.floor(empty / 9))
    s = M.toggleNotes(s)
    s = M.input(s, peer, right)
    expect(s.notes[peer]).toBe(1 << (right - 1))
    s = M.toggleNotes(s)
    s = M.input(s, empty, right)
    expect(s.values[empty]).toBe(right)
    expect(s.notes[peer]).toBe(0)
    s = M.undo(s)
    expect(s.values[empty]).toBe(0)
    expect(s.notes[peer]).toBe(1 << (right - 1))
  })

  it('counts mistakes only while the checker is on, once per wrong entry', () => {
    let s = M.newState(p)
    s = M.input(s, empty, wrongDigit)
    expect(s.mistakes).toBe(0)
    s = M.toggleMistakes(s)
    expect(s.mistakes).toBe(1)
    s = M.toggleMistakes(s)
    s = M.toggleMistakes(s)
    expect(s.mistakes).toBe(1)
    s = M.erase(s, empty)
    expect(s.values[empty]).toBe(0)
    s = M.input(s, empty, right)
    expect(s.mistakes).toBe(1)
  })

  it('detects a solved board and scores it', () => {
    const s = { ...M.newState(p), values: parseGrid(p.solution) }
    expect(M.isSolved(s)).toBe(true)
    expect(M.score(s, 60_000)).toBe(1)
    expect(M.score({ ...s, mistakes: 2 }, 60_000)).toBeCloseTo(0.84)
    expect(M.score(s, M.TARGET_MINUTES[1] * 60000 * 3)).toBeCloseTo(0.75)
  })

  it('tracks remaining digits', () => {
    const s = { ...M.newState(p), values: parseGrid(p.solution) }
    expect(M.remaining(s).slice(1)).toEqual(new Array(9).fill(0))
  })
})
