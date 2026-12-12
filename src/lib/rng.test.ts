import { describe, expect, it } from 'vitest'
import { createRng, hashString, mulberry32 } from './rng'

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    const seqA = Array.from({ length: 50 }, () => a.next())
    const seqB = Array.from({ length: 50 }, () => b.next())
    expect(seqA).toEqual(seqB)
  })

  it('differs between seeds', () => {
    expect(createRng(1).next()).not.toEqual(createRng(2).next())
  })

  it('matches the reference mulberry32 sequence', () => {
    const f = mulberry32(1)
    expect(f()).toBeCloseTo(0.6270739405881613, 12)
    expect(f()).toBeCloseTo(0.002735721180215478, 12)
  })

  it('int stays in range and hits both ends', () => {
    const r = createRng(7)
    const seen = new Set<number>()
    for (let i = 0; i < 2000; i++) {
      const n = r.int(3, 8)
      expect(n).toBeGreaterThanOrEqual(3)
      expect(n).toBeLessThanOrEqual(8)
      seen.add(n)
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6, 7, 8])
  })

  it('shuffle is a deterministic permutation and leaves input alone', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    const s1 = createRng(9).shuffle(input)
    const s2 = createRng(9).shuffle(input)
    expect(s1).toEqual(s2)
    expect([...s1].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('pick and weightedIndex respect weights', () => {
    const r = createRng(3)
    expect(() => r.pick([])).toThrow()
    const counts = [0, 0, 0]
    for (let i = 0; i < 3000; i++) counts[r.weightedIndex([0, 1, 3])]++
    expect(counts[0]).toBe(0)
    expect(counts[2] / counts[1]).toBeGreaterThan(2.3)
    expect(counts[2] / counts[1]).toBeLessThan(3.8)
  })

  it('fork gives a reproducible independent stream', () => {
    const a = createRng(5).fork()
    const b = createRng(5).fork()
    expect(a.next()).toEqual(b.next())
  })

  it('hashString is stable', () => {
    expect(hashString('2026-12-12')).toBe(hashString('2026-12-12'))
    expect(hashString('a')).not.toBe(hashString('b'))
    expect(hashString('x')).toBeGreaterThanOrEqual(0)
  })
})
