import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { canSwap, categoryWeights, pickDaily, swapSlot, type PickerGame, type PickerRecord } from './session'

const MANY: PickerGame[] = [
  { id: 'sudoku', category: 'logic', kind: 'long' },
  { id: 'kakuro', category: 'numbers', kind: 'long' },
  { id: 'tiles', category: 'spatial', kind: 'long' },
  { id: 'crossword', category: 'words', kind: 'long' },
  { id: 'arithmetic', category: 'numbers', kind: 'drill' },
  { id: 'nback', category: 'memory', kind: 'drill' },
  { id: 'rotate', category: 'spatial', kind: 'drill' },
  { id: 'anagram', category: 'words', kind: 'drill' },
  { id: 'syllogism', category: 'logic', kind: 'drill' },
  { id: 'pairs', category: 'memory', kind: 'drill' },
]

const PHASE1: PickerGame[] = [
  { id: 'sudoku', category: 'logic', kind: 'long' },
  { id: 'arithmetic', category: 'numbers', kind: 'drill' },
  { id: 'nback', category: 'memory', kind: 'drill' },
]

const cat = (id: string) => MANY.find((g) => g.id === id)!.category

describe('pickDaily', () => {
  it('picks one long and two drills from three different categories', () => {
    for (let i = 0; i < 60; i++) {
      const day = addDays('2026-12-01', i)
      const slots = pickDaily(day, MANY, [])
      expect(slots.map((s) => s.kind)).toEqual(['long', 'drill', 'drill'])
      const cats = slots.map((s) => cat(s.gameId))
      expect(new Set(cats).size).toBe(3)
      for (const s of slots) expect(MANY.find((g) => g.id === s.gameId)!.kind).toBe(s.kind)
    }
  })

  it('is deterministic for the date and history, whatever the game order', () => {
    const a = pickDaily('2026-12-12', MANY, [])
    const b = pickDaily('2026-12-12', [...MANY].reverse(), [])
    expect(a).toEqual(b)
  })

  it('varies across dates', () => {
    const combos = new Set<string>()
    for (let i = 0; i < 30; i++) combos.add(pickDaily(addDays('2026-12-01', i), MANY, []).map((s) => s.gameId).join())
    expect(combos.size).toBeGreaterThan(5)
  })

  it('gives each slot a seed that depends on the date', () => {
    const a = pickDaily('2026-12-12', PHASE1, [])
    const b = pickDaily('2026-12-13', PHASE1, [])
    expect(a[0].gameId).toBe(b[0].gameId)
    expect(a[0].seed).not.toBe(b[0].seed)
  })

  it('with the phase 1 games always picks the same three', () => {
    for (let i = 0; i < 20; i++) {
      const slots = pickDaily(addDays('2026-12-01', i), PHASE1, [])
      expect(slots.map((s) => s.gameId).sort()).toEqual(['arithmetic', 'nback', 'sudoku'])
      expect(slots[0].gameId).toBe('sudoku')
    }
  })

  it('only picks games that exist and copes with too few', () => {
    expect(pickDaily('2026-12-12', [], [])).toEqual([])
    const onlyDrills = pickDaily('2026-12-12', PHASE1.slice(1), [])
    expect(onlyDrills.map((s) => s.kind)).toEqual(['drill', 'drill'])
  })

  it('allows a repeated category rather than an empty slot', () => {
    const games: PickerGame[] = [
      { id: 'sudoku', category: 'logic', kind: 'long' },
      { id: 'd1', category: 'logic', kind: 'drill' },
      { id: 'd2', category: 'logic', kind: 'drill' },
    ]
    const slots = pickDaily('2026-12-12', games, [])
    expect(slots.map((s) => s.gameId).sort()).toEqual(['d1', 'd2', 'sudoku'])
  })

  it('favours categories played least in the previous 7 days', () => {
    const day0 = '2026-12-01'
    let logicLong = 0
    let logicLongHeavy = 0
    for (let i = 0; i < 300; i++) {
      const day = addDays(day0, i)
      const heavy: PickerRecord[] = Array.from({ length: 6 }, (_, k) => ({ category: 'logic', day: addDays(day, -1 - (k % 7)) }))
      if (pickDaily(day, MANY, [])[0].gameId === 'sudoku') logicLong++
      if (pickDaily(day, MANY, heavy)[0].gameId === 'sudoku') logicLongHeavy++
    }
    expect(logicLong).toBeGreaterThan(50) // about a quarter of 300
    expect(logicLongHeavy).toBeLessThan(logicLong / 2.5)
  })

  it('ignores plays from today and from more than 7 days ago', () => {
    const day = '2026-12-12'
    const w = categoryWeights(day, [
      { category: 'logic', day },
      { category: 'logic', day: '2026-12-04' },
      { category: 'words', day: '2026-12-05' },
      { category: 'words', day: '2026-12-11' },
    ])
    expect(w.logic).toBe(1)
    expect(w.words).toBeCloseTo(1 / 3)
    expect(pickDaily(day, MANY, [{ category: 'logic', day }])).toEqual(pickDaily(day, MANY, []))
  })
})

describe('swap', () => {
  const day = '2026-12-12'

  it('replaces a slot with another game of the same kind, once', () => {
    const slots = pickDaily(day, MANY, [])
    for (const i of [0, 1, 2]) {
      const next = swapSlot(day, slots, i, MANY, [])!
      expect(next).not.toBeNull()
      expect(next[i].gameId).not.toBe(slots[i].gameId)
      expect(next[i].kind).toBe(slots[i].kind)
      expect(next[i].swapped).toBe(true)
      expect(new Set(next.map((s) => s.gameId)).size).toBe(3)
      expect(new Set(next.map((s) => cat(s.gameId))).size).toBe(3)
      expect(next.filter((_, k) => k !== i)).toEqual(slots.filter((_, k) => k !== i))
      expect(canSwap(next, i, MANY)).toBe(false)
      expect(swapSlot(day, next, i, MANY, [])).toBeNull()
    }
  })

  it('is deterministic', () => {
    const slots = pickDaily(day, MANY, [])
    expect(swapSlot(day, slots, 1, MANY, [])).toEqual(swapSlot(day, slots, 1, MANY, []))
  })

  it('refuses done slots and slots with no alternative', () => {
    const slots = pickDaily(day, MANY, [])
    const done = slots.map((s, i) => (i === 0 ? { ...s, done: true } : s))
    expect(swapSlot(day, done, 0, MANY, [])).toBeNull()
    const p1 = pickDaily(day, PHASE1, [])
    expect([0, 1, 2].map((i) => canSwap(p1, i, PHASE1))).toEqual([false, false, false])
  })
})
