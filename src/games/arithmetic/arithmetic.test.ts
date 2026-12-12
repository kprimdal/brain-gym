import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { makeProblem, nextProblem, sprintScore } from './generator'

/** Evaluates the display text independently of the generator. */
function evaluate(text: string): number {
  const js = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  expect(js).toMatch(/^[\d\s+\-*/()]+$/)
  return Function(`return (${js})`)() as number
}

function numbers(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number)
}

describe('arithmetic generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: whole, non-negative answers that match the text`, () => {
      const r = createRng(level * 31)
      for (let i = 0; i < 2000; i++) {
        const p = makeProblem(level, r)
        expect(Number.isInteger(p.answer)).toBe(true)
        expect(p.answer).toBeGreaterThanOrEqual(0)
        expect(evaluate(p.text)).toBe(p.answer)
      }
    })
  }

  it('level 1 is single-digit addition and subtraction only', () => {
    const r = createRng(1)
    for (let i = 0; i < 500; i++) {
      const p = makeProblem(1, r)
      expect(p.text).toMatch(/^\d [+−] \d$/)
      for (const n of numbers(p.text)) expect(n).toBeLessThanOrEqual(9)
    }
  })

  it('level 2 stays within two-digit operands and single-digit multiplication', () => {
    const r = createRng(2)
    for (let i = 0; i < 500; i++) {
      const p = makeProblem(2, r)
      expect(p.text).not.toMatch(/÷/)
      for (const n of numbers(p.text)) expect(n).toBeLessThanOrEqual(99)
      if (p.text.includes('×')) for (const n of numbers(p.text)) expect(n).toBeLessThanOrEqual(9)
    }
  })

  it('level 3 introduces tables up to 12 and whole division', () => {
    const r = createRng(3)
    const ops = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const p = makeProblem(3, r)
      ops.add(p.text.match(/[+−×÷]/)![0])
      if (p.text.includes('×')) for (const n of numbers(p.text)) expect(n).toBeLessThanOrEqual(12)
      if (p.text.includes('÷')) expect(numbers(p.text)[1]).toBeLessThanOrEqual(12)
    }
    expect(ops.size).toBe(4)
  })

  it('level 4 has two-digit by one-digit multiplication', () => {
    const r = createRng(4)
    const found = Array.from({ length: 500 }, () => makeProblem(4, r)).some((p) => /^\d{2} × \d$/.test(p.text))
    expect(found).toBe(true)
  })

  it('level 5 has two-digit by two-digit multiplication and mixed chains', () => {
    const r = createRng(5)
    const ps = Array.from({ length: 500 }, () => makeProblem(5, r))
    expect(ps.some((p) => /^\d{2} × \d{2}$/.test(p.text))).toBe(true)
    expect(ps.some((p) => (p.text.match(/[+−×÷]/g) ?? []).length >= 2)).toBe(true)
  })

  it('is deterministic and never repeats a problem back to back', () => {
    const a = createRng(9)
    const b = createRng(9)
    let prev
    for (let i = 0; i < 300; i++) {
      const p = nextProblem(1, a, prev)
      expect(nextProblem(1, b, prev)).toEqual(p)
      if (prev) expect(p.text).not.toBe(prev.text)
      prev = p
    }
  })

  it('scores by target and accuracy', () => {
    expect(sprintScore(1, 30, 0)).toBe(1)
    expect(sprintScore(1, 15, 0)).toBe(0.5)
    expect(sprintScore(1, 30, 10)).toBe(0.75)
    expect(sprintScore(5, 0, 0)).toBe(0)
  })
})
