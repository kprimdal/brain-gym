import { beforeEach, describe, expect, it } from 'vitest'
import { dayKey } from './dates'
import { currentLevel, ensureDailySession, getProgress, recordResult, runKey, saveProgress, swapDaily } from './progress'
import { GAMES, buildRegistry, getGame } from './registry'
import { getState, resetStorage, updateState } from './storage'

const sudoku = () => getGame('sudoku')!

describe('registry', () => {
  it('discovers the phase 1 games (and any added later)', () => {
    expect(GAMES.map((g) => g.id)).toEqual(expect.arrayContaining(['arithmetic', 'nback', 'sudoku']))
    for (const g of GAMES) expect(g.howTo.length).toBeGreaterThan(20)
  })

  it('rejects modules whose id does not match the folder or that are incomplete', () => {
    const good = GAMES[0]
    const list = buildRegistry({
      [`../games/${good.id}/index.ts`]: { default: good },
      '../games/other/index.ts': { default: { ...good } },
      '../games/broken/index.tsx': { default: { id: 'broken' } },
      '../games/empty/index.ts': {},
    })
    expect(list.map((g) => g.id)).toEqual([good.id])
  })
})

describe('progress', () => {
  beforeEach(() => resetStorage())

  it('creates the daily session once and keeps it for the day', () => {
    const a = ensureDailySession('2026-12-12')
    const b = ensureDailySession('2026-12-12')
    expect(a).toEqual(b)
    expect(a.slots.map((s) => s.kind)).toEqual(['long', 'drill', 'drill'])
    const longs = GAMES.filter((g) => g.kind === 'long').length
    expect(swapDaily('2026-12-12', 0)).toBe(longs > 1)
    expect(swapDaily('2026-12-12', 0)).toBe(false) // only once
  })

  it('records a result, marks the slot done and clears saved progress', () => {
    const day = dayKey()
    ensureDailySession(day)
    const run = { mode: 'daily' as const, day, slot: 0 }
    saveProgress(run, { gameId: 'sudoku', level: 1, seed: 1, state: { x: 1 }, elapsedMs: 1000, updatedAt: 0 })
    expect(getProgress(run)).toBeDefined()
    const out = recordResult(run, sudoku(), 1, { completed: true, score: 0.9 }, 300000)
    expect(out.record.durationMs).toBe(300000)
    expect(getState().daily[day].slots[0].done).toBe(true)
    expect(getProgress(run)).toBeUndefined()
    expect(getState().results).toHaveLength(1)
  })

  it('moves the staircase only for results at the current level', () => {
    const run = { mode: 'free' as const, gameId: 'sudoku' }
    recordResult(run, sudoku(), 3, { completed: true, score: 1 }, 1)
    recordResult(run, sudoku(), 3, { completed: true, score: 1 }, 1)
    expect(currentLevel('sudoku')).toBe(1)
    recordResult(run, sudoku(), 1, { completed: true, score: 1 }, 1)
    const out = recordResult(run, sudoku(), 1, { completed: true, score: 0.95 }, 1)
    expect(out.change).toBe(1)
    expect(currentLevel('sudoku')).toBe(2)
  })

  it('clamps bad scores', () => {
    const out = recordResult({ mode: 'free', gameId: 'sudoku' }, sudoku(), 1, { completed: true, score: 7 }, 1)
    expect(out.record.score).toBe(1)
  })

  it("turns yesterday's unfinished daily puzzle into a free-play save", () => {
    updateState((s) => {
      s.inProgress[runKey({ mode: 'daily', day: '2026-12-11', slot: 0 })] = {
        gameId: 'sudoku',
        level: 2,
        seed: 5,
        state: {},
        elapsedMs: 10,
        updatedAt: 0,
      }
    })
    ensureDailySession('2026-12-12')
    expect(getState().inProgress['daily:2026-12-11:0']).toBeUndefined()
    expect(getState().inProgress['free:sudoku'].seed).toBe(5)
  })
})
