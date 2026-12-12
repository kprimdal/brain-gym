import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { UNITS } from '../sudoku/engine'
import { analyseKiller, generateKiller, givensMask, KILLER_LEVELS } from './generator'
import * as M from './model'
import { comboUnion, solveSums, type SumGroup } from './sumsolver'

const SEEDS_PER_LEVEL = 30

describe('sum solver', () => {
  it('knows which digits can make a sum', () => {
    const all = 0x1ff
    const digits = (m: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => m & (1 << (d - 1)))
    expect(digits(comboUnion(2, 3, all))).toEqual([1, 2])
    expect(digits(comboUnion(2, 17, all))).toEqual([8, 9])
    expect(digits(comboUnion(3, 6, all))).toEqual([1, 2, 3])
    expect(digits(comboUnion(2, 10, all))).toEqual([1, 2, 3, 4, 6, 7, 8, 9]) // never 5+5
    expect(comboUnion(2, 2, all)).toBe(0)
    expect(digits(comboUnion(9, 45, all))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  // Brute force over tiny random instances: the solver must count the same.
  it('counts solutions like brute force on small random instances', () => {
    const rng = createRng(4242)
    for (let t = 0; t < 120; t++) {
      const cells = rng.int(2, 5)
      const groups: SumGroup[] = []
      const ng = rng.int(1, 4)
      for (let g = 0; g < ng; g++) {
        const members = rng.shuffle(Array.from({ length: cells }, (_, i) => i)).slice(0, rng.int(2, cells))
        groups.push({ cells: members, sum: rng.chance(0.7) ? rng.int(3, 9 * members.length - 6) : 0 })
      }
      let brute = 0
      const vals = new Array(cells).fill(1)
      const ok = () =>
        groups.every((g) => {
          const v = g.cells.map((c) => vals[c])
          return new Set(v).size === v.length && (!g.sum || v.reduce((a, b) => a + b, 0) === g.sum)
        })
      const rec = (i: number) => {
        if (i === cells) return void (ok() && brute++)
        for (let d = 1; d <= 9; d++) (vals[i] = d), rec(i + 1)
      }
      rec(0)
      const res = solveSums({ cellCount: cells, groups }, { limit: 100000 })
      expect(res.count).toBe(brute)
    }
  })
})

/** The puzzle's own rules only (units and cages), without the solver's derived 45-rule groups. */
function plainCount(cages: M.KillerState['cages'], givens: string) {
  const groups: SumGroup[] = [...UNITS.map((cells) => ({ cells, sum: 45 })), ...cages.map((c) => ({ cells: c.cells, sum: c.sum }))]
  return solveSums({ cellCount: 81, groups }, { limit: 2, init: givensMask(givens), maxNodes: 200000 })
}

describe('killer generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: valid cages, one solution (${SEEDS_PER_LEVEL} seeds)`, () => {
      const cfg = KILLER_LEVELS[level]
      for (let k = 1; k <= SEEDS_PER_LEVEL; k++) {
        const p = generateKiller(level, createRng(k * 7919 + level))
        const sol = [...p.solution].map(Number)
        // Solution is a sudoku.
        for (const u of UNITS) expect(new Set(u.map((i) => sol[i])).size).toBe(9)
        // Cages partition the grid, are connected, have no repeat and the right sum.
        const seen = new Set<number>()
        for (const c of p.cages) {
          for (const i of c.cells) {
            expect(seen.has(i)).toBe(false)
            seen.add(i)
          }
          expect(new Set(c.cells.map((i) => sol[i])).size).toBe(c.cells.length)
          expect(c.cells.reduce((t, i) => t + sol[i], 0)).toBe(c.sum)
          const set = new Set(c.cells)
          const reach = new Set([c.cells[0]])
          const stack = [c.cells[0]]
          while (stack.length) {
            const x = stack.pop()!
            for (const nb of [x - 9, x + 9, x % 9 ? x - 1 : -1, x % 9 < 8 ? x + 1 : -1]) {
              if (set.has(nb) && !reach.has(nb)) (reach.add(nb), stack.push(nb))
            }
          }
          expect(reach.size).toBe(c.cells.length)
        }
        expect(seen.size).toBe(81)
        // Givens agree with the solution and stay few.
        ;[...p.givens].forEach((ch, i) => ch !== '0' && expect(ch).toBe(p.solution[i]))
        const givens = [...p.givens].filter((ch) => ch !== '0').length
        expect(givens).toBeLessThanOrEqual(cfg.givens + 6)
        if (level >= 3) expect(givens).toBe(0)
        expect(p.cages.filter((c) => c.cells.length === 1).length).toBeLessThanOrEqual(cfg.maxSingles)
        // Unique, both with the generator's solver and with the plain rules.
        const a = analyseKiller(p.cages, p.givens)
        expect(a.count).toBe(1)
        expect(a.solutions[0].join('')).toBe(p.solution)
        if (cfg.noSearch) expect(a.nodes).toBe(1)
        else expect(a.nodes).toBeLessThanOrEqual(cfg.maxNodes)
        const plain = plainCount(p.cages, p.givens)
        expect(plain.aborted).toBe(false)
        expect(plain.count).toBe(1)
      }
    }, 120_000)
  }

  it('gets harder: average cage size grows with the level', () => {
    const avg = [1, 3, 5].map((level) => {
      let cells = 0
      let cages = 0
      for (let k = 0; k < 8; k++) {
        const p = generateKiller(level, createRng(k + 100))
        cells += 81
        cages += p.cages.length
      }
      return cells / cages
    })
    expect(avg[1]).toBeGreaterThan(avg[0])
    expect(avg[2]).toBeGreaterThan(avg[1])
  })

  it('is deterministic per seed', () => {
    expect(generateKiller(4, createRng(5))).toEqual(generateKiller(4, createRng(5)))
    expect(generateKiller(4, createRng(5)).solution).not.toBe(generateKiller(4, createRng(6)).solution)
  })

  it('generates quickly', () => {
    const t = performance.now()
    for (let k = 0; k < 10; k++) generateKiller(5, createRng(k + 900))
    expect((performance.now() - t) / 10).toBeLessThan(400)
  })
})

describe('killer model', () => {
  const p = generateKiller(1, createRng(1))
  const empty = [...p.givens].findIndex((c) => c === '0')
  const right = Number(p.solution[empty])
  const wrong = (right % 9) + 1

  it('places, undoes and keeps the cages through moves', () => {
    let s = M.newState(p)
    s = M.input(s, empty, right)
    expect(s.values[empty]).toBe(right)
    expect(s.cages).toBe(p.cages)
    s = M.toggleNotes(s)
    expect(s.kind).toBe('killer')
    s = M.undo(M.toggleNotes(s))
    expect(s.values[empty]).toBe(0)
    expect(M.isKillerState(JSON.parse(JSON.stringify(s)))).toBe(true)
  })

  it('counts mistakes only while Check is on', () => {
    let s = M.newState(p)
    s = M.input(s, empty, wrong)
    expect(s.mistakes).toBe(0)
    s = M.toggleMistakes(s)
    expect(s.mistakes).toBe(1)
    s = M.input(M.input(s, empty, right), empty, wrong)
    expect(s.mistakes).toBe(1) // same wrong digit is counted once
  })

  it('solves when every cell matches', () => {
    let s = M.newState(p)
    for (let i = 0; i < 81; i++) if (!M.isGiven(s, i)) s = M.input(s, i, Number(p.solution[i]))
    expect(M.isSolved(s)).toBe(true)
  })

  it('colours neighbouring cages differently', () => {
    const colours = M.cageColours(p.cages)
    const of = M.cageIndex(p.cages)
    for (let i = 0; i < 81; i++) {
      if (i % 9 < 8 && of[i] !== of[i + 1]) expect(colours[of[i]]).not.toBe(colours[of[i + 1]])
      if (i < 72 && of[i] !== of[i + 9]) expect(colours[of[i]]).not.toBe(colours[of[i + 9]])
    }
  })

  it('scores: quick and clean near 1, slow or sloppy lower, staircase-friendly', () => {
    const s = { ...M.newState(p), level: 3 }
    const target = M.TARGET_MINUTES[3] * 60000
    expect(M.score(s, target * 0.5)).toBe(1)
    expect(M.score(s, target)).toBeCloseTo(0.85)
    expect(M.score(s, target * 1.3)).toBeGreaterThan(0.7)
    expect(M.score(s, target * 2)).toBeCloseTo(0.5)
    expect(M.score(s, target * 2.2)).toBeLessThan(0.5)
    expect(M.score({ ...s, mistakes: 3 }, target * 0.5)).toBeCloseTo(0.76)
    expect(M.score({ ...s, mistakes: 30 }, target * 9)).toBe(0.1)
  })
})
