import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { COMPARES, CONFIG, makeCompare, makeExpr, makeRound, QUESTIONS, roundScore, valueScore, type Question } from './generator'

/** Evaluates the display text independently of the generator. */
function evaluate(text: string): number {
  const pct = text.match(/^(\d+)% of ([\d,]+)$/)
  if (pct) return (Number(pct[1]) * Number(pct[2].replace(/,/g, ''))) / 100
  const js = text.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/')
  expect(js).toMatch(/^[\d\s+*/]+$/)
  return Function(`return (${js})`)() as number
}
const operands = (text: string) => (text.replace(/,/g, '').match(/\d+/g) ?? []).map(Number)

describe('estimation generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: text matches value, operands awkward, gaps in band (100 seeds)`, () => {
      const cfg = CONFIG[level]
      for (let seed = 0; seed < 100; seed++) {
        const round = makeRound(level, createRng(seed * 31 + level))
        expect(round).toHaveLength(QUESTIONS)
        expect(round.filter((q) => q.kind === 'compare')).toHaveLength(COMPARES)
        expect(round[0].kind).toBe('value')
        for (let i = 1; i < round.length; i++) {
          expect(round[i].kind === 'compare' && round[i - 1].kind === 'compare').toBe(false)
        }
        for (const q of round) {
          if (q.kind === 'value') {
            expect(evaluate(q.expr.text)).toBeCloseTo(q.expr.value, 6)
            expect(q.expr.value).toBeGreaterThan(5)
            // Operands never end in 0, except the percentage itself at low levels.
            const ops = q.expr.text.includes('%') ? operands(q.expr.text).slice(1) : operands(q.expr.text)
            for (const n of ops) expect(n % 10).not.toBe(0)
            if (q.expr.text.includes('÷')) expect(Number.isInteger(q.expr.value)).toBe(false)
          } else {
            const [a, b] = [q.left, q.right]
            const gap = Math.abs(a.value - b.value) / Math.min(a.value, b.value)
            expect(gap).toBeGreaterThanOrEqual(cfg.gap[0])
            expect(gap).toBeLessThanOrEqual(cfg.gap[1])
            for (const e of [a, b]) {
              if (/[×÷%+]/.test(e.text)) expect(evaluate(e.text)).toBeCloseTo(e.value, 6)
              else expect(Number(e.text.replace(/,/g, ''))).toBe(e.value)
            }
          }
        }
      }
    })
  }

  it('is deterministic per seed and level', () => {
    expect(makeRound(3, createRng(5))).toEqual(makeRound(3, createRng(5)))
    expect(makeRound(3, createRng(5))).not.toEqual(makeRound(3, createRng(6)))
  })

  it('numbers grow and margins shrink with level', () => {
    const median = (level: number, name: 'mul' | 'div' | 'sum' | 'pct') => {
      const r = createRng(level)
      const xs = Array.from({ length: 200 }, () => makeExpr(level, name, r).value).sort((a, b) => a - b)
      return xs[100]
    }
    for (let l = 1; l < 5; l++) {
      expect(median(l + 1, 'mul')).toBeGreaterThan(median(l, 'mul'))
      expect(median(l + 1, 'sum')).toBeGreaterThan(median(l, 'sum'))
      expect(CONFIG[l + 1].tolerance).toBeLessThan(CONFIG[l].tolerance)
      expect(CONFIG[l + 1].gap[1]).toBeLessThan(CONFIG[l].gap[1])
    }
  })

  it('levels 3-5 compare two expressions', () => {
    const r = createRng(3)
    for (let i = 0; i < 50; i++) {
      const q = makeCompare(4, r) as Extract<Question, { kind: 'compare' }>
      expect(/[×÷%+]/.test(q.left.text) && /[×÷%+]/.test(q.right.text)).toBe(true)
    }
  })

  it('generates a round fast', () => {
    const t = performance.now()
    for (let s = 0; s < 50; s++) makeRound(5, createRng(s))
    expect((performance.now() - t) / 50).toBeLessThan(20)
  })
})

describe('estimation scoring', () => {
  it('full inside the margin, linear to zero at three times it', () => {
    expect(valueScore(1, 1000, 1000)).toBe(1)
    expect(valueScore(1, 1200, 1000)).toBe(1)
    expect(valueScore(1, 1400, 1000)).toBeCloseTo(0.5)
    expect(valueScore(1, 1600, 1000)).toBe(0)
    expect(valueScore(5, 1060, 1000)).toBeCloseTo(0.9)
    expect(valueScore(3, null, 1000)).toBe(0)
  })

  it('round score: a solid game lands in the middle-to-high band', () => {
    expect(roundScore(Array(12).fill(1))).toBe(1)
    // Ten on the mark and two misses: still raises.
    expect(roundScore([...Array(10).fill(1), 0, 0])).toBeGreaterThanOrEqual(0.8)
    // Half on the mark: no change.
    expect(roundScore([...Array(6).fill(1), ...Array(6).fill(0.3)])).toBeGreaterThan(0.5)
    expect(roundScore([...Array(5).fill(1), ...Array(7).fill(0)])).toBeLessThan(0.5)
  })
})
