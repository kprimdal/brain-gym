import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { LEVELS as ALL_LEVELS } from '../../lib/types'
import { TIERS } from './data/english'
import { alternatives, isAnswer, LEVELS, looksInflected, makeLexicon, makeRound, roundScore, sortKey } from './generator'

const lex = makeLexicon(TIERS)

describe('word data', () => {
  it('has four tiers of lowercase 3-8 letter words, under the size budget', () => {
    expect(TIERS).toHaveLength(4)
    const all = [...lex.tier.keys()]
    expect(all.every((w) => /^[a-z]{3,8}$/.test(w))).toBe(true)
    expect(all.length).toBeGreaterThan(30000)
    expect(TIERS.join(' ').length).toBeLessThan(600_000)
  })
  it('keeps blocked words out of targets', () => {
    for (const w of ['rape', 'whore', 'bitch']) expect(lex.tier.get(w) ?? 4).toBe(4)
  })
  it('targets are base forms', () => {
    const has = (x: string) => lex.tier.has(x)
    for (const w of ['gardens', 'walked', 'happier', 'biggest', 'mixed', 'spies', 'running']) expect(looksInflected(w, has)).toBe(true)
    for (const w of ['garden', 'animal', 'station']) expect(looksInflected(w, has)).toBe(false)
  })
})

describe('generator', () => {
  it('is deterministic per seed and level', () => {
    for (const level of ALL_LEVELS) expect(makeRound(level, createRng(11), lex)).toEqual(makeRound(level, createRng(11), lex))
    expect(makeRound(2, createRng(1), lex)).not.toEqual(makeRound(2, createRng(2), lex))
  })

  for (const level of ALL_LEVELS) {
    it(`level ${level}: valid, solvable, unrepeated anagrams across 100 seeds`, () => {
      const spec = LEVELS[level]
      const lens = new Set(spec.pools.map((p) => p.len))
      const maxTier = Math.max(...spec.pools.map((p) => p.tier))
      for (let seed = 1; seed <= 100; seed++) {
        const round = makeRound(level, createRng(seed * 31), lex)
        expect(round).toHaveLength(40)
        expect(new Set(round.map((a) => sortKey(a.word))).size).toBe(40)
        for (const a of round) {
          expect(lens.has(a.word.length)).toBe(true)
          expect(lex.tier.get(a.word)).toBeLessThanOrEqual(maxTier)
          expect(sortKey(a.letters.join(''))).toBe(sortKey(a.word))
          expect(lex.tier.has(a.letters.join(''))).toBe(false)
          expect(isAnswer(lex, a.letters, a.word)).toBe(true)
        }
      }
    })
  }

  it('words get longer and rarer with level', () => {
    const avgLen = (lv: 1 | 2 | 3 | 4 | 5) => {
      const p = LEVELS[lv].pools
      const w = p.reduce((a, b) => a + b.weight, 0)
      return p.reduce((a, b) => a + b.len * b.weight, 0) / w
    }
    for (let lv = 2; lv <= 5; lv++) expect(avgLen(lv as 2)).toBeGreaterThan(avgLen((lv - 1) as 1))
    expect(Math.max(...LEVELS[5].pools.map((p) => p.tier))).toBeGreaterThan(Math.max(...LEVELS[1].pools.map((p) => p.tier)))
  })

  it('generates fast', () => {
    const t0 = performance.now()
    const fresh = makeLexicon(TIERS)
    for (const level of ALL_LEVELS) makeRound(level, createRng(5), fresh)
    expect(performance.now() - t0).toBeLessThan(1000)
  })
})

describe('answers', () => {
  it('accepts any valid word with the same letters', () => {
    const letters = 'tsop'.split('')
    for (const w of ['stop', 'pots', 'tops', 'spot', 'post']) expect(isAnswer(lex, letters, w)).toBe(true)
    expect(isAnswer(lex, letters, 'tsop')).toBe(false)
    expect(isAnswer(lex, letters, 'stoop')).toBe(false)
    expect(isAnswer(lex, letters, 'sot')).toBe(false)
    expect(alternatives(lex, 'stop')).toEqual(expect.arrayContaining(['pots', 'spot', 'tops']))
    expect(alternatives(lex, 'stop')).not.toContain('stop')
  })
})

describe('scoring', () => {
  it('weighs solved against the target and skips against accuracy', () => {
    expect(roundScore(1, 0, 0)).toBe(0)
    expect(roundScore(1, 12, 0)).toBe(1)
    expect(roundScore(1, 20, 0)).toBe(1)
    expect(roundScore(1, 6, 0)).toBeCloseTo(0.5)
    expect(roundScore(3, 7, 1)).toBeCloseTo(7 / 8)
    expect(roundScore(5, 3, 1)).toBeCloseTo(0.75 * 0.75)
    for (const lv of ALL_LEVELS) {
      const s = roundScore(lv, LEVELS[lv].target - 1, 0)
      expect(s).toBeGreaterThan(0.7)
      expect(s).toBeLessThan(0.95)
    }
  })
})
