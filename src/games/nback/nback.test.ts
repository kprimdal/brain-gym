import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { CONFIG, makeSequence, nbackScore, tally, TARGET_RATE } from './generator'

describe('n-back', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: exact number of matches, none accidental`, () => {
      const { n, trials } = CONFIG[level]
      for (let s = 0; s < 100; s++) {
        const seq = makeSequence(n, trials, createRng(s))
        expect(seq.positions).toHaveLength(trials)
        let matches = 0
        seq.positions.forEach((p, i) => {
          expect(p).toBeGreaterThanOrEqual(0)
          expect(p).toBeLessThan(9)
          const isMatch = i >= n && seq.positions[i - n] === p
          expect(seq.targets[i]).toBe(isMatch)
          if (isMatch) matches++
        })
        expect(matches).toBe(Math.round(TARGET_RATE * (trials - n)))
      }
    })
  }

  it('levels go deeper or faster', () => {
    expect([1, 2, 3, 4, 5].map((l) => CONFIG[l].n)).toEqual([1, 2, 3, 3, 4])
    expect(CONFIG[4].intervalMs).toBeLessThan(CONFIG[3].intervalMs)
  })

  it('is deterministic', () => {
    expect(makeSequence(2, 25, createRng(4))).toEqual(makeSequence(2, 25, createRng(4)))
  })

  it('scores hits minus false alarms over targets', () => {
    const seq = makeSequence(2, 25, createRng(1))
    const targets = seq.targets.flatMap((t, i) => (t ? [i] : []))
    const nonTargets = seq.targets.flatMap((t, i) => (!t ? [i] : []))
    expect(nbackScore(tally(seq, new Set(targets)))).toBe(1)
    expect(nbackScore(tally(seq, new Set()))).toBe(0)
    const half = new Set([...targets.slice(0, 4), nonTargets[0]])
    const t = tally(seq, half)
    expect(t).toEqual({ hits: 4, misses: targets.length - 4, falseAlarms: 1, targets: targets.length })
    expect(nbackScore(t)).toBeCloseTo(3 / targets.length)
    expect(nbackScore(tally(seq, new Set(nonTargets)))).toBe(0)
  })
})
