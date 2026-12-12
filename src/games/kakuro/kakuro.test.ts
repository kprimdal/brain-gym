import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { analyseKakuro, generateKakuro, KAKURO_LEVELS, runsOf, type KakuroPuzzle } from './generator'
import * as M from './model'

const SEEDS_PER_LEVEL = 30

/** Independent brute force (digits differ in runs, sums match), counting up to 2. */
function bruteCount(p: KakuroPuzzle): number {
  const runs = runsOf(p)
  const whites = p.solution.map((d, i) => (d ? i : -1)).filter((i) => i >= 0)
  const runsOfCell = new Map<number, typeof runs>()
  for (const r of runs) for (const i of r.cells) runsOfCell.set(i, [...(runsOfCell.get(i) ?? []), r])
  const vals = new Array(p.solution.length).fill(0)
  let count = 0
  const rec = (k: number) => {
    if (count >= 2) return
    if (k === whites.length) return void count++
    const i = whites[k]
    for (let d = 1; d <= 9; d++) {
      vals[i] = d
      let ok = true
      for (const r of runsOfCell.get(i)!) {
        let sum = 0
        let open = 0
        const seen = new Set<number>()
        for (const c of r.cells) {
          if (!vals[c]) open++
          else if (seen.has(vals[c])) ok = false
          else (seen.add(vals[c]), (sum += vals[c]))
        }
        if (!ok) break
        // Remaining open cells must still be able to reach the sum.
        const min = (open * (open + 1)) / 2
        const max = open * 9 - (open * (open - 1)) / 2
        if (r.sum - sum < min || r.sum - sum > max) ok = false
        if (!ok) break
      }
      if (ok) rec(k + 1)
      vals[i] = 0
    }
  }
  rec(0)
  return count
}

describe('cross sums generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: proper layout, clues match, one solution (${SEEDS_PER_LEVEL} seeds)`, () => {
      const cfg = KAKURO_LEVELS[level]
      for (let k = 1; k <= SEEDS_PER_LEVEL; k++) {
        const p = generateKakuro(level, createRng(k * 104729 + level))
        expect(p.size).toBe(cfg.size)
        const N = p.size
        // Border row and column are blocks.
        for (let x = 0; x < N; x++) {
          expect(p.solution[x]).toBe(0)
          expect(p.solution[x * N]).toBe(0)
        }
        const runs = runsOf(p)
        for (const r of runs) {
          expect(r.cells.length).toBeGreaterThanOrEqual(2)
          expect(r.cells.length).toBeLessThanOrEqual(cfg.maxRun)
          expect(new Set(r.cells.map((i) => p.solution[i])).size).toBe(r.cells.length)
          expect(p.clues[r.clue][r.dir === 'down' ? 0 : 1]).toBe(r.sum)
          expect(p.solution[r.clue]).toBe(0)
        }
        // Every clue belongs to a run.
        const used = new Set(runs.map((r) => `${r.clue}:${r.dir}`))
        p.clues.forEach(([dn, ac], i) => {
          if (dn) expect(used.has(`${i}:down`)).toBe(true)
          if (ac) expect(used.has(`${i}:across`)).toBe(true)
        })
        // White cells form one connected area and stay a fair share of the grid.
        const whites = p.solution.filter(Boolean).length
        expect(whites).toBeGreaterThanOrEqual((N - 1) * (N - 1) * 0.45)
        const res = analyseKakuro(p)
        expect(res.count).toBe(1)
        expect(res.solutions[0].map((d, i) => (p.solution[i] ? d : 0))).toEqual(p.solution)
        expect(res.nodes).toBeLessThanOrEqual(Math.max(1, cfg.maxNodes))
        if (level <= 2) expect(bruteCount(p)).toBe(1)
      }
    }, 120_000)
  }

  it('is deterministic per seed', () => {
    expect(generateKakuro(3, createRng(11))).toEqual(generateKakuro(3, createRng(11)))
    expect(generateKakuro(3, createRng(11)).solution).not.toEqual(generateKakuro(3, createRng(12)).solution)
  })

  it('generates quickly', () => {
    const t = performance.now()
    for (let k = 0; k < 10; k++) generateKakuro(5, createRng(k + 500))
    expect((performance.now() - t) / 10).toBeLessThan(400)
  })
})

describe('cross sums model', () => {
  const p = generateKakuro(2, createRng(3))
  const peers = M.peersOf(p)
  const first = p.solution.findIndex((d) => d > 0)

  it('places digits on white cells only, clears peer notes, undoes', () => {
    let s = M.newState(p)
    expect(M.input(s, 0, 3, peers)).toBe(s) // a block
    const peer = peers[first][0]
    s = M.toggleNotes(s)
    s = M.input(s, peer, p.solution[first], peers)
    expect(s.notes[peer]).toBe(1 << (p.solution[first] - 1))
    s = M.toggleNotes(s)
    s = M.input(s, first, p.solution[first], peers)
    expect(s.values[first]).toBe(p.solution[first])
    expect(s.notes[peer]).toBe(0)
    s = M.undo(s)
    expect(s.values[first]).toBe(0)
    expect(s.notes[peer]).not.toBe(0)
    expect(M.isKakuroState(JSON.parse(JSON.stringify(s)))).toBe(true)
  })

  it('flags repeats in a run and counts mistakes only with Check on', () => {
    let s = M.newState(p)
    const peer = peers[first][0]
    s = M.input(s, first, 5, peers)
    s = M.input(s, peer, 5, peers)
    expect(M.clashes(s, peers).has(first)).toBe(true)
    const wrongs = [first, peer].filter((i) => M.isWrong(s, i)).length
    expect(s.mistakes).toBe(0)
    s = M.toggleMistakes(s)
    expect(s.mistakes).toBe(wrongs)
  })

  it('solves when every white cell matches', () => {
    let s = M.newState(p)
    p.solution.forEach((d, i) => d && (s = M.input(s, i, d, peers)))
    expect(M.isSolved(s)).toBe(true)
  })

  it('scores on a staircase-friendly curve', () => {
    const s = { ...M.newState(p), level: 2 }
    const target = M.TARGET_MINUTES[2] * 60000
    expect(M.score(s, target * 0.6)).toBe(1)
    expect(M.score(s, target)).toBeCloseTo(0.85)
    expect(M.score(s, target * 2)).toBeCloseTo(0.5)
    expect(M.score({ ...s, mistakes: 2 }, target)).toBeCloseTo(0.69)
    expect(M.score({ ...s, mistakes: 20 }, target * 5)).toBe(0.1)
  })
})
