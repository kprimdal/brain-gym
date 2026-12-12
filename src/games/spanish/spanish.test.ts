import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { LEVELS as ALL_LEVELS, type Level } from '../../lib/types'
import { DECK_TEXT } from './deck'
import * as M from './model'

const deck = M.parseDeck(DECK_TEXT)
const byId = new Map(deck.map((e) => [e.id, e]))
const get = (id: string) => byId.get(id)!

describe('deck', () => {
  it('has at least 600 entries across every topic and level', () => {
    expect(deck.length).toBeGreaterThanOrEqual(600)
    for (const t of Object.keys(M.TOPIC_LABEL)) expect(deck.some((e) => e.topic === t)).toBe(true)
    for (const lv of ALL_LEVELS) expect(deck.filter((e) => e.level === lv).length).toBeGreaterThanOrEqual(20)
    expect(deck.filter((e) => e.level === 1).length).toBeGreaterThanOrEqual(100)
  })
  it('has unique Spanish forms and unique English glosses', () => {
    const es = deck.flatMap((e) => [e.es, ...e.alt].map(M.fold))
    expect(new Set(es).size).toBe(es.length)
    const en = deck.map((e) => e.en.toLowerCase())
    expect(new Set(en).size).toBe(en.length)
  })
  it('covers the topics he meets', () => {
    for (const t of ['cafe', 'restaurant', 'shop', 'food', 'services', 'admin', 'home', 'school', 'numbers', 'time', 'directions'] as const) {
      expect(deck.filter((e) => e.topic === t).length).toBeGreaterThanOrEqual(25)
    }
  })
  it('entries are well formed', () => {
    for (const e of deck) {
      expect(e.es.length).toBeGreaterThan(0)
      expect(e.en.length).toBeGreaterThan(0)
      expect(e.es).not.toMatch(/ = |\s{2}/)
      expect(e.en).not.toMatch(/—/)
    }
  })
})

describe('typed answers', () => {
  it('accepts exact, accent-free and ñ-free answers', () => {
    expect(M.checkTyped(get('la cuenta'), 'la cuenta')).toEqual({ ok: true, note: null })
    expect(M.checkTyped(get('la cuenta'), '  La Cuenta ')).toEqual({ ok: true, note: null })
    expect(M.checkTyped(get('el jamón'), 'el jamon')).toEqual({ ok: true, note: 'accents' })
    expect(M.checkTyped(get('la piña'), 'la pina')).toEqual({ ok: true, note: 'accents' })
    expect(M.checkTyped(get('¿cuánto cuesta?'), 'cuanto cuesta')).toEqual({ ok: true, note: 'accents' })
    expect(M.checkTyped(get('¿cuánto cuesta?'), '¿Cuánto cuesta?')).toEqual({ ok: true, note: null })
  })
  it('handles articles: optional, same gender ok, wrong gender wrong', () => {
    expect(M.checkTyped(get('la cuenta'), 'cuenta')).toEqual({ ok: true, note: 'article' })
    expect(M.checkTyped(get('la cuenta'), 'una cuenta')).toEqual({ ok: true, note: 'other-form' })
    expect(M.checkTyped(get('la cuenta'), 'el cuenta')).toEqual({ ok: false, note: 'article' })
    expect(M.checkTyped(get('el agua'), 'agua')).toEqual({ ok: true, note: 'article' })
    expect(M.checkTyped(get('los deberes'), 'las deberes')).toEqual({ ok: false, note: 'article' })
  })
  it('accepts listed alternatives', () => {
    expect(M.checkTyped(get('la nevera'), 'el frigorifico').ok).toBe(true)
    expect(M.checkTyped(get('el bolígrafo'), 'boli').ok).toBe(true)
    expect(M.checkTyped(get('encantado'), 'encantada')).toEqual({ ok: true, note: 'other-form' })
  })
  it('rejects wrong and empty answers', () => {
    expect(M.checkTyped(get('la cuenta'), '')).toEqual({ ok: false, note: null })
    expect(M.checkTyped(get('la cuenta'), 'la cuentas')).toEqual({ ok: false, note: null })
    expect(M.checkTyped(get('el cuchillo'), 'el tenedor').ok).toBe(false)
  })
})

describe('Leitner boxes', () => {
  it('moves right answers up and wrong ones back to box 1', () => {
    let s = { ...M.emptyStore(), round: 1 }
    s = M.record(s, 'hola', true)
    expect(s.cards.hola).toEqual({ box: 2, last: 1 })
    s = M.record({ ...s, round: 3 }, 'hola', true)
    expect(s.cards.hola.box).toBe(3)
    s = M.record(s, 'hola', false)
    expect(s.cards.hola.box).toBe(1)
    for (let i = 0; i < 10; i++) s = M.record(s, 'hola', true)
    expect(s.cards.hola.box).toBe(M.MAX_BOX)
  })
  it('due intervals grow with the box', () => {
    expect(M.isDue({ box: 1, last: 5 }, 6)).toBe(true)
    expect(M.isDue({ box: 2, last: 5 }, 6)).toBe(false)
    expect(M.isDue({ box: 2, last: 5 }, 7)).toBe(true)
    expect(M.isDue({ box: 5, last: 5 }, 20)).toBe(false)
    expect(M.isDue({ box: 5, last: 5 }, 21)).toBe(true)
  })
  it('recovers from junk in storage', () => {
    expect(M.asStore(undefined)).toEqual(M.emptyStore())
    expect(M.asStore({ v: 9 })).toEqual(M.emptyStore())
  })
})

describe('rounds', () => {
  const store = { ...M.emptyStore(), round: 1 }

  it('are deterministic for the same seed, level and store', () => {
    for (const lv of ALL_LEVELS) expect(M.buildRound(lv, createRng(42), deck, store)).toEqual(M.buildRound(lv, createRng(42), deck, store))
    expect(M.buildRound(1, createRng(1), deck, store)).not.toEqual(M.buildRound(1, createRng(2), deck, store))
  })

  for (const lv of ALL_LEVELS) {
    it(`level ${lv}: valid questions across 100 seeds`, () => {
      const spec = M.LEVELS[lv]
      for (let seed = 1; seed <= 100; seed++) {
        const qs = M.buildRound(lv, createRng(seed), deck, store)
        expect(qs).toHaveLength(spec.count)
        expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length)
        for (const q of qs) {
          const e = get(q.id)
          expect(e.level).toBeLessThanOrEqual(lv)
          if (q.kind === 'type') {
            expect(spec.mix[2]).toBeGreaterThan(0)
            continue
          }
          expect(q.options).toHaveLength(4)
          expect(new Set(q.options).size).toBe(4)
          const want = q.kind === 'es-en' ? e.en : e.es
          expect(q.options![q.answer!]).toBe(want)
          expect(q.options!.filter((o) => o === want)).toHaveLength(1)
        }
      }
    })
  }

  it('move from recognition to typing as the level rises', () => {
    const share = (lv: Level, kind: M.QuestionKind) => {
      let n = 0
      let all = 0
      const seen: M.Store = { v: 1, round: 50, cards: Object.fromEntries(deck.map((e) => [e.id, { box: 3, last: 49 }])) }
      for (let seed = 0; seed < 40; seed++) {
        for (const q of M.buildRound(lv, createRng(seed), deck, seen)) {
          all++
          if (q.kind === kind) n++
        }
      }
      return n / all
    }
    expect(share(1, 'es-en')).toBe(1)
    expect(share(2, 'type')).toBe(0)
    expect(share(2, 'en-es')).toBeGreaterThan(0.3)
    expect(share(3, 'type')).toBeGreaterThan(0.2)
    expect(share(4, 'type')).toBeGreaterThan(share(3, 'type'))
    expect(share(5, 'type')).toBe(1)
  })

  it('unseen words are never typed: the first meeting is multiple choice', () => {
    for (const lv of [3, 4, 5] as const) {
      for (let seed = 0; seed < 30; seed++) {
        for (const q of M.buildRound(lv, createRng(seed), deck, store)) expect(q.kind).not.toBe('type')
      }
    }
  })

  it('bring missed words back first and hold back well-known ones', () => {
    const missed = ['la cuenta', 'el cuchillo', 'la cebolla']
    const known = deck.filter((e) => e.level <= 2 && !missed.includes(e.id)).map((e) => e.id)
    const s: M.Store = {
      v: 1,
      round: 10,
      cards: {
        ...Object.fromEntries(known.map((id) => [id, { box: 5, last: 9 }])),
        ...Object.fromEntries(missed.map((id) => [id, { box: 1, last: 9 }])),
      },
    }
    for (let seed = 0; seed < 20; seed++) {
      const ids = M.buildRound(2, createRng(seed), deck, s).map((q) => q.id)
      for (const id of missed) expect(ids).toContain(id)
    }
  })

  it('draws new words mostly from the current level', () => {
    const qs = M.buildRound(3, createRng(9), deck, store)
    const atLevel = qs.filter((q) => get(q.id).level === 3).length
    expect(atLevel).toBeGreaterThanOrEqual(8)
    expect(atLevel).toBeLessThan(qs.length)
  })

  it('scores the share right', () => {
    expect(M.roundScore(15, 15)).toBe(1)
    expect(M.roundScore(12, 15)).toBeCloseTo(0.8)
    expect(M.roundScore(0, 0)).toBe(0)
  })
})
