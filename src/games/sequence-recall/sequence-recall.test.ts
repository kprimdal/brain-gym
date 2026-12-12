import { describe, expect, it } from 'vitest'
import { CONFIG, litAt, makeSequence, rightBeforeError, showDuration } from './generator'
import { effectiveSpan, MAX_TRIALS, spanScore, spanStart, spanStep, type SpanState } from './span'

describe('sequence-recall generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: distinct in-grid cells, deterministic, across 200 seeds`, () => {
      const cfg = CONFIG[level]
      for (let seed = 0; seed < 200; seed++) {
        for (let length = cfg.start; length <= cfg.target + 1; length++) {
          const side = cfg.grid(length)
          const seq = makeSequence(seed, side, length, 0)
          expect(seq).toHaveLength(length)
          expect(new Set(seq).size).toBe(length)
          for (const c of seq) {
            expect(c).toBeGreaterThanOrEqual(0)
            expect(c).toBeLessThan(side * side)
          }
          if (side > 3) {
            for (let i = 1; i < seq.length; i++) {
              const [a, b] = [seq[i - 1], seq[i]]
              const near = Math.abs((a % side) - (b % side)) <= 1 && Math.abs(Math.floor(a / side) - Math.floor(b / side)) <= 1
              expect(near).toBe(false)
            }
          }
          expect(makeSequence(seed, side, length, 0)).toEqual(seq)
        }
      }
    })
  }

  it('a second attempt at the same length is a different sequence', () => {
    let same = 0
    for (let seed = 0; seed < 100; seed++) {
      if (makeSequence(seed, 4, 6, 0).join() === makeSequence(seed, 4, 6, 1).join()) same++
    }
    expect(same).toBe(0)
  })

  it('difficulty rises: longer targets, bigger grids, faster pace', () => {
    for (let l = 1; l < 5; l++) {
      const [a, b] = [CONFIG[l], CONFIG[l + 1]]
      expect(b.target).toBeGreaterThan(a.target)
      expect(b.grid(b.target)).toBeGreaterThanOrEqual(a.grid(a.target))
      expect(b.showMs + b.gapMs).toBeLessThan(a.showMs + a.gapMs)
    }
    // The grid grows within a round at levels 2 and 4.
    expect(CONFIG[2].grid(CONFIG[2].start)).toBeLessThan(CONFIG[2].grid(CONFIG[2].target))
    expect(CONFIG[4].grid(CONFIG[4].start)).toBeLessThan(CONFIG[4].grid(CONFIG[4].target))
  })

  it('lights each cell in turn with a gap', () => {
    const cfg = CONFIG[1]
    const seq = [4, 0, 8]
    expect(litAt(cfg, seq, -1)).toBe(-1)
    expect(litAt(cfg, seq, 0)).toBe(4)
    expect(litAt(cfg, seq, cfg.showMs + 1)).toBe(-1)
    expect(litAt(cfg, seq, cfg.showMs + cfg.gapMs)).toBe(0)
    expect(litAt(cfg, seq, showDuration(cfg, 3))).toBe(-1)
  })

  it('counts taps right before the first error', () => {
    expect(rightBeforeError([1, 2, 3], [1, 2, 3])).toBe(3)
    expect(rightBeforeError([1, 2, 3], [1, 5])).toBe(1)
    expect(rightBeforeError([1, 2, 3], [9])).toBe(0)
  })
})

describe('span round and score', () => {
  const play = (level: number, results: ('ok' | number)[]) => {
    const cfg = CONFIG[level]
    let s: SpanState = spanStart(cfg)
    for (const r of results) s = spanStep(cfg, s, r === 'ok' ? s.length : r)
    return s
  }

  it('grows on success, ends after two misses in a row', () => {
    const s = play(3, ['ok', 'ok', 0, 'ok', 1, 2])
    expect(s.longest).toBe(6)
    expect(s.length).toBe(7)
    expect(s.over).toBe(true)
  })

  it('one miss then a success keeps going', () => {
    const s = play(3, [0, 'ok'])
    expect(s.over).toBe(false)
    expect(s.longest).toBe(4)
  })

  it('ends after a success one above the target, or after MAX_TRIALS', () => {
    const s = play(1, ['ok', 'ok', 'ok'])
    expect(s.longest).toBe(5)
    expect(s.over).toBe(true)
    const alt: ('ok' | number)[] = []
    for (let i = 0; i < MAX_TRIALS; i++) alt.push(i % 2 ? 'ok' : 0)
    expect(play(5, alt).over).toBe(true)
  })

  it('reaching the target scores 1; a near miss raises; two short lowers', () => {
    const cfg = CONFIG[3] // start 4, target 6
    expect(spanScore(cfg, play(3, ['ok', 'ok', 'ok', 0, 0]))).toBe(1)
    // 5 done, 5 of 6 right on the miss at 6: 5.83 -> above 0.85
    const near = play(3, ['ok', 'ok', 5, 4])
    expect(effectiveSpan(cfg, near)).toBeCloseTo(5 + 5 / 6)
    expect(spanScore(cfg, near)).toBeGreaterThanOrEqual(0.85)
    // 5 done, nothing at 6: middle band
    const mid = spanScore(cfg, play(3, ['ok', 'ok', 0, 0]))
    expect(mid).toBeGreaterThanOrEqual(0.5)
    expect(mid).toBeLessThan(0.85)
    // Failing the start length: lowers
    expect(spanScore(cfg, play(3, [1, 2]))).toBeLessThan(0.5)
  })
})
