import { beforeEach, describe, expect, it } from 'vitest'
import { getState, migrate, resetStorage, STORAGE_KEY, subscribe, updateState, type KeyValueStore } from './storage'

function mapStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  }
}

describe('storage', () => {
  beforeEach(() => resetStorage())

  it('starts empty and persists under one versioned key', () => {
    const store = mapStore()
    resetStorage(store)
    expect(getState().results).toEqual([])
    updateState((s) => {
      s.seenHowTo.sudoku = true
    })
    expect(Object.keys(store.data)).toEqual([STORAGE_KEY])
    expect(JSON.parse(store.data[STORAGE_KEY]).version).toBe(1)
    resetStorage(store)
    expect(getState().seenHowTo.sudoku).toBe(true)
  })

  it('survives corrupt or foreign data', () => {
    resetStorage(mapStore({ [STORAGE_KEY]: '{not json' }))
    expect(getState().version).toBe(1)
    expect(migrate({ version: 99 }).results).toEqual([])
    expect(migrate(null).levels).toEqual({})
  })

  it('does not mutate the previous state and notifies subscribers', () => {
    const before = getState()
    let calls = 0
    subscribe(() => calls++)
    updateState((s) => {
      s.levels.x = { level: 2, up: 0, down: 0 }
    })
    expect(before.levels.x).toBeUndefined()
    expect(getState().levels.x.level).toBe(2)
    expect(calls).toBe(1)
  })
})
