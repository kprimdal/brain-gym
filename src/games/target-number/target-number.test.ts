import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { CONFIG, makePuzzle, makeRound, roundScore, targetScore } from './generator'
import { checkSteps, combine, reachable, solve } from './solver'

describe('target-number solver', () => {
  it('combines by the rules', () => {
    expect(combine(3, 8, '−')).toBe(5)
    expect(combine(8, 8, '−')).toBeNull()
    expect(combine(3, 12, '÷')).toBe(4)
    expect(combine(5, 12, '÷')).toBeNull()
    expect(combine(6, 7, '×')).toBe(42)
  })

  it('finds a shortest solution and rejects the impossible', () => {
    expect(solve([2, 3, 4], 24)).toHaveLength(2)
    expect(solve([1, 1, 1], 50)).toBeNull()
    expect(solve([25, 50, 75, 100, 3, 6], 952)).not.toBeNull()
  })

  it('reachable() agrees with an independent brute force on small sets', () => {
    // Brute force: every value of every pair-combination tree, with the same cap.
    const brute = (pool: number[], out: Set<number>) => {
      for (const v of pool) out.add(v)
      for (let i = 0; i < pool.length; i++)
        for (let j = i + 1; j < pool.length; j++)
          for (const op of ['+', '−', '×', '÷'] as const) {
            const r = combine(pool[i], pool[j], op)
            if (r === null || r > 4000) continue
            brute([...pool.filter((_, k) => k !== i && k !== j), r], out)
          }
      return out
    }
    const rng = createRng(7)
    for (let t = 0; t < 30; t++) {
      const nums = Array.from({ length: 4 }, () => rng.int(1, 12))
      const a = [...reachable(nums).keys()].sort((x, y) => x - y)
      const b = [...brute(nums, new Set())].sort((x, y) => x - y)
      expect(a).toEqual(b)
    }
  })
})

describe('target-number generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: every target is reachable exactly, verified across 200 seeds`, () => {
      const cfg = CONFIG[level]
      for (let seed = 0; seed < 200; seed++) {
        const p = makePuzzle(level, createRng(seed * 7919 + level))
        expect(p.numbers).toHaveLength(cfg.small + cfg.large)
        expect(p.target).toBeGreaterThanOrEqual(cfg.min)
        expect(p.target).toBeLessThanOrEqual(cfg.max)
        expect(p.numbers).not.toContain(p.target)
        // The stored solution is legal and lands on the target.
        expect(checkSteps(p.numbers, p.solution)).toBe(p.target)
        // It is a shortest one, and the difficulty is in the level's band.
        expect(p.solution.length).toBe(p.minOps)
        expect(p.minOps).toBeGreaterThanOrEqual(cfg.minOps)
        expect(p.minOps).toBeLessThanOrEqual(cfg.maxOps)
        // An independent search cannot do it in fewer steps.
        expect(solve(p.numbers, p.target)!.length).toBe(p.minOps)
      }
    }, 60_000)
  }

  it('is deterministic per seed and level', () => {
    for (const level of [1, 3, 5]) {
      expect(makeRound(level, createRng(42))).toEqual(makeRound(level, createRng(42)))
    }
    expect(makeRound(2, createRng(1))).not.toEqual(makeRound(2, createRng(2)))
  })

  it('a round never repeats a target and has the configured length', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      for (let seed = 0; seed < 20; seed++) {
        const r = makeRound(level, createRng(seed))
        expect(r).toHaveLength(CONFIG[level].rounds)
        expect(new Set(r.map((p) => p.target)).size).toBe(r.length)
      }
    }
  })

  it('difficulty rises: more numbers, larger targets, more steps', () => {
    const avg = (level: number, f: (p: ReturnType<typeof makePuzzle>) => number) => {
      let t = 0
      for (let s = 0; s < 60; s++) t += f(makePuzzle(level, createRng(s)))
      return t / 60
    }
    for (let l = 1; l < 5; l++) {
      expect(avg(l + 1, (p) => p.target)).toBeGreaterThan(avg(l, (p) => p.target))
      expect(avg(l + 1, (p) => p.minOps)).toBeGreaterThanOrEqual(avg(l, (p) => p.minOps))
    }
  })

  it('generates a level 5 round well under a second', () => {
    let worst = 0
    for (let s = 0; s < 20; s++) {
      const t = performance.now()
      makeRound(5, createRng(s))
      worst = Math.max(worst, performance.now() - t)
    }
    expect(worst).toBeLessThan(250)
  })
})

describe('target-number scoring', () => {
  it('exact is full, near misses are partial, far misses are zero', () => {
    expect(targetScore(3, 0)).toBe(1)
    expect(targetScore(3, 1)).toBeCloseTo(0.7)
    expect(targetScore(3, 8)).toBeGreaterThan(0)
    expect(targetScore(3, 9)).toBe(0)
    expect(targetScore(1, 4)).toBe(0)
  })

  it('round score is the mean, with unplayed targets as zero', () => {
    expect(roundScore(1, [0, 0, 0])).toBe(1)
    expect(roundScore(1, [0, 0, 1])).toBeCloseTo(0.9)
    expect(roundScore(1, [0, null, null])).toBeCloseTo(1 / 3)
    // Two exact and one far miss stays in the middle band; one exact drops.
    expect(roundScore(1, [0, 0, 50])).toBeGreaterThanOrEqual(0.5)
    expect(roundScore(1, [0, 0, 50])).toBeLessThan(0.85)
    expect(roundScore(1, [0, 50, 50])).toBeLessThan(0.5)
  })
})
