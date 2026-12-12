import { describe, expect, it } from 'vitest'
import { CONFIG, makeDigits, rightBeforeError, showDuration, shownAt } from './generator'
import { spanScore, spanStart, spanStep, type SpanState } from './span'

describe('digit-span generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: valid digits, no near repeats or counting runs, deterministic (200 seeds)`, () => {
      const cfg = CONFIG[level]
      for (let seed = 0; seed < 200; seed++) {
        for (let length = cfg.start; length <= cfg.target + 1; length++) {
          for (const attempt of [0, 1]) {
            const d = makeDigits(seed, length, attempt)
            expect(d).toHaveLength(length)
            for (let i = 0; i < d.length; i++) {
              expect(Number.isInteger(d[i]) && d[i] >= 0 && d[i] <= 9).toBe(true)
              if (i >= 1) expect(d[i]).not.toBe(d[i - 1])
              if (i >= 2) {
                expect(d[i]).not.toBe(d[i - 2])
                const run = d[i - 1] - d[i - 2] === d[i] - d[i - 1] && Math.abs(d[i] - d[i - 1]) === 1
                expect(run).toBe(false)
              }
            }
            expect(makeDigits(seed, length, attempt)).toEqual(d)
          }
        }
      }
    })
  }

  it('retries at the same length use new digits', () => {
    let same = 0
    for (let seed = 0; seed < 100; seed++) if (makeDigits(seed, 6, 0).join() === makeDigits(seed, 6, 1).join()) same++
    expect(same).toBe(0)
  })

  it('difficulty rises: longer targets and faster digits', () => {
    for (let l = 1; l < 5; l++) {
      expect(CONFIG[l + 1].target).toBeGreaterThan(CONFIG[l].target)
      expect(CONFIG[l + 1].start).toBeGreaterThanOrEqual(CONFIG[l].start)
      expect(CONFIG[l + 1].showMs + CONFIG[l + 1].gapMs).toBeLessThan(CONFIG[l].showMs + CONFIG[l].gapMs)
    }
  })

  it('checks the entry against the reversed digits', () => {
    expect(rightBeforeError([3, 8, 1], [1, 8, 3])).toBe(3)
    expect(rightBeforeError([3, 8, 1], [3, 8, 1])).toBe(0)
    expect(rightBeforeError([3, 8, 1, 6], [6, 1, 3, 8])).toBe(2)
  })

  it('shows each digit in turn with a blank between', () => {
    const cfg = CONFIG[2]
    expect(shownAt(cfg, 3, 0)).toBe(0)
    expect(shownAt(cfg, 3, cfg.showMs)).toBe(-1)
    expect(shownAt(cfg, 3, cfg.showMs + cfg.gapMs)).toBe(1)
    expect(shownAt(cfg, 3, showDuration(cfg, 3))).toBe(-1)
  })
})

describe('digit-span scoring', () => {
  const play = (level: number, results: ('ok' | number)[]) => {
    const cfg = CONFIG[level]
    let s: SpanState = spanStart(cfg)
    for (const r of results) s = spanStep(cfg, s, r === 'ok' ? s.length : r)
    return { cfg, s }
  }
  it('target reached: 1; one short with good partial: raises; two short: middle; start failed: lowers', () => {
    const a = play(4, ['ok', 'ok', 'ok', 0, 0]) // 5, 6, 7 done
    expect(spanScore(a.cfg, a.s)).toBe(1)
    const b = play(4, ['ok', 'ok', 6, 5]) // 6 done, 6 of 7 on the miss
    expect(spanScore(b.cfg, b.s)).toBeGreaterThanOrEqual(0.85)
    const c = play(4, ['ok', 0, 0]) // 5 done only
    expect(spanScore(c.cfg, c.s)).toBeGreaterThanOrEqual(0.5)
    expect(spanScore(c.cfg, c.s)).toBeLessThan(0.85)
    const d = play(4, [0, 1])
    expect(spanScore(d.cfg, d.s)).toBeLessThan(0.5)
    expect(d.s.over).toBe(true)
  })
})
