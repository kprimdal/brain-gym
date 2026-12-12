import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { countFutoshiki, FUTOSHIKI_LEVELS, generateFutoshiki, logicSolves, shapeOf, type FutoshikiPuzzle } from './generator'
import * as M from './model'

const SEEDS_PER_LEVEL = 60

/** Plain backtracking without any propagation, counting up to 2 (n <= 5). */
function bruteCount(p: FutoshikiPuzzle): number {
  const { n } = p
  const vals = p.givens.slice()
  let count = 0
  const okAt = (i: number) => {
    const r = Math.floor(i / n)
    const c = i % n
    for (let k = 0; k < n; k++) {
      if (k !== c && vals[r * n + k] === vals[i]) return false
      if (k !== r && vals[k * n + c] === vals[i]) return false
    }
    return p.signs.every(([a, b]) => !vals[a] || !vals[b] || vals[a] < vals[b])
  }
  const rec = (i: number) => {
    if (count >= 2) return
    if (i === n * n) return void count++
    if (p.givens[i]) return void (okAt(i) && rec(i + 1))
    for (let d = 1; d <= n; d++) {
      vals[i] = d
      if (okAt(i)) rec(i + 1)
    }
    vals[i] = 0
  }
  rec(0)
  return count
}

describe('more or less generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: Latin square, signs hold, one solution by the level's logic (${SEEDS_PER_LEVEL} seeds)`, () => {
      const cfg = FUTOSHIKI_LEVELS[level]
      for (let k = 1; k <= SEEDS_PER_LEVEL; k++) {
        const p = generateFutoshiki(level, createRng(k * 32452843 + level))
        const { n } = p
        expect(n).toBe(cfg.n)
        for (let r = 0; r < n; r++) {
          expect(new Set(p.solution.slice(r * n, r * n + n)).size).toBe(n)
          expect(new Set(Array.from({ length: n }, (_, x) => p.solution[x * n + r])).size).toBe(n)
        }
        expect(p.solution.every((d) => d >= 1 && d <= n)).toBe(true)
        for (const [a, b] of p.signs) {
          expect(p.solution[a]).toBeLessThan(p.solution[b])
          const adjacent = Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n))
          expect(adjacent).toBe(true)
        }
        p.givens.forEach((g, i) => g && expect(g).toBe(p.solution[i]))
        const shape = shapeOf(n, p.signs)
        expect(logicSolves(shape, p.givens, cfg.tier)).toBe(true)
        if (cfg.tier === 2) expect(logicSolves(shape, p.givens, 1)).toBe(false)
        expect(countFutoshiki(shape, p.givens, 2).count).toBe(1)
        if (n <= 5) expect(bruteCount(p)).toBe(1)
      }
    }, 120_000)
  }

  it('is deterministic per seed', () => {
    expect(generateFutoshiki(5, createRng(3))).toEqual(generateFutoshiki(5, createRng(3)))
    expect(generateFutoshiki(5, createRng(3)).solution).not.toEqual(generateFutoshiki(5, createRng(4)).solution)
  })

  it('generates quickly', () => {
    const t = performance.now()
    for (let k = 0; k < 20; k++) generateFutoshiki(5, createRng(k))
    expect((performance.now() - t) / 20).toBeLessThan(100)
  })
})

describe('more or less model', () => {
  const p = generateFutoshiki(2, createRng(10))
  const empty = p.givens.findIndex((g) => g === 0)

  it('places, ignores givens, undoes', () => {
    let s = M.newState(p)
    const given = p.givens.findIndex((g) => g !== 0)
    if (given >= 0) expect(M.input(s, given, 1)).toBe(s)
    s = M.input(s, empty, p.solution[empty])
    expect(s.values[empty]).toBe(p.solution[empty])
    expect(M.input(s, empty, 9).values[empty]).toBe(p.solution[empty]) // out of range
    s = M.undo(s)
    expect(s.values[empty]).toBe(0)
  })

  it('flags repeats and broken signs, counting each rule break once', () => {
    let s = M.newState(p)
    const n = p.n
    const row = Math.floor(empty / n)
    const other = Array.from({ length: n }, (_, c) => row * n + c).find((i) => i !== empty && p.givens[i] === 0)!
    s = M.input(s, empty, 1)
    s = M.input(s, other, 1)
    expect(M.conflicts(s).cells.has(other)).toBe(true)
    expect(s.mistakes).toBe(1)
    const [a, b] = p.signs[0]
    let t = M.newState(p)
    if (!p.givens[a] && !p.givens[b]) {
      t = M.input(M.input(t, a, n), b, 1)
      expect(M.conflicts(t).signs.has(0)).toBe(true)
    }
  })

  it('solves when every cell matches', () => {
    let s = M.newState(p)
    p.solution.forEach((d, i) => !p.givens[i] && (s = M.input(s, i, d)))
    expect(M.isSolved(s)).toBe(true)
    expect(M.conflicts(s).cells.size).toBe(0)
  })

  it('scores on a staircase-friendly curve', () => {
    const target = M.TARGET_SECONDS[3] * 1000
    expect(M.score(3, target * 0.5, 0)).toBe(1)
    expect(M.score(3, target, 0)).toBeCloseTo(0.85)
    expect(M.score(3, target * 2, 0)).toBeCloseTo(0.5)
    expect(M.score(3, target, 2)).toBeCloseTo(0.75)
    expect(M.score(3, target * 9, 20)).toBe(0.1)
  })
})
