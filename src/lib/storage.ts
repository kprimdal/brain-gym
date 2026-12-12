import type { Category, GameKind, Level } from './types'

/**
 * All persistent data lives in ONE localStorage key, as one versioned JSON
 * document. Read with `getState()`, write with `updateState(draft => ...)`.
 * Never touch localStorage directly from games or screens.
 *
 * Changing the shape: bump `SCHEMA_VERSION`, add a step to `migrate()`.
 */

export const STORAGE_KEY = 'holding-pattern:v1'
export const SCHEMA_VERSION = 1

export interface PlayRecord {
  gameId: string
  category: Category
  kind: GameKind
  level: Level
  score: number
  completed: boolean
  /** Active (unpaused) play time. */
  durationMs: number
  mistakes?: number
  /** Local day key, YYYY-MM-DD. */
  day: string
  /** Epoch ms when finished. */
  at: number
  mode: 'daily' | 'free'
}

/** Staircase state per game. `up`/`down` count consecutive high/low results. */
export interface LevelState {
  level: Level
  up: number
  down: number
}

export interface DailySlot {
  kind: GameKind
  gameId: string
  seed: number
  swapped: boolean
  done: boolean
  score?: number
  durationMs?: number
}

export interface DailySession {
  day: string
  slots: DailySlot[]
}

/** A long puzzle that was started and not finished. Keyed by run key (see session.ts). */
export interface InProgress {
  gameId: string
  level: Level
  seed: number
  state: unknown
  elapsedMs: number
  updatedAt: number
}

export interface AppState {
  version: typeof SCHEMA_VERSION
  results: PlayRecord[]
  levels: Record<string, LevelState>
  daily: Record<string, DailySession>
  inProgress: Record<string, InProgress>
  seenHowTo: Record<string, boolean>
  /** Free-form per-game storage (personal bests etc.). Use getGameData/setGameData. */
  gameData: Record<string, unknown>
}

export function emptyState(): AppState {
  return {
    version: SCHEMA_VERSION,
    results: [],
    levels: {},
    daily: {},
    inProgress: {},
    seenHowTo: {},
    gameData: {},
  }
}

/** Minimal Storage interface so tests can inject an in-memory backend. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  }
}

function defaultBackend(): KeyValueStore {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = '__hp_probe__'
      localStorage.setItem(probe, '1')
      localStorage.removeItem(probe)
      return localStorage
    }
  } catch {
    // Private mode or disabled storage: fall through to memory.
  }
  return memoryStore()
}

let backend: KeyValueStore = defaultBackend()
let cache: AppState | null = null
const listeners = new Set<(s: AppState) => void>()

/** Upgrades any older stored document to the current shape. Unknown or broken input yields a fresh state. */
export function migrate(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') return emptyState()
  const doc = raw as Partial<AppState> & { version?: number }
  if (doc.version !== SCHEMA_VERSION) {
    // Future: if (doc.version === 1) doc = v1ToV2(doc) ...
    return emptyState()
  }
  const base = emptyState()
  return {
    ...base,
    ...doc,
    results: Array.isArray(doc.results) ? doc.results : [],
    levels: doc.levels ?? {},
    daily: doc.daily ?? {},
    inProgress: doc.inProgress ?? {},
    seenHowTo: doc.seenHowTo ?? {},
    gameData: doc.gameData ?? {},
    version: SCHEMA_VERSION,
  }
}

export function getState(): AppState {
  if (!cache) {
    let parsed: unknown = null
    try {
      const text = backend.getItem(STORAGE_KEY)
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = null
    }
    cache = migrate(parsed)
  }
  return cache
}

/**
 * Apply a change. The mutator gets a deep copy it may mutate freely (or return
 * a replacement). The result is saved and subscribers are notified.
 */
export function updateState(mutator: (draft: AppState) => AppState | void): AppState {
  const draft = structuredClone(getState())
  const next = mutator(draft) ?? draft
  cache = next
  try {
    backend.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (err) {
    console.error('[storage] save failed', err)
  }
  for (const fn of listeners) fn(next)
  return next
}

export function subscribe(fn: (s: AppState) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getGameData<T>(gameId: string): T | undefined {
  return getState().gameData[gameId] as T | undefined
}

export function setGameData(gameId: string, value: unknown): void {
  updateState((s) => {
    s.gameData[gameId] = value
  })
}

/** Test helper: swap the backend (defaults to a fresh in-memory store) and drop the cache. */
export function resetStorage(next: KeyValueStore = memoryStore()): void {
  backend = next
  cache = null
  listeners.clear()
}
