import { addDays, dayKey, daysBetween } from './dates'
import { GAMES, getGame } from './registry'
import { pickDaily, swapSlot, type PickerGame } from './session'
import { applyScore, initialLevelState } from './staircase'
import { getState, updateState, type AppState, type DailySession, type InProgress, type PlayRecord } from './storage'
import type { GameModule, GameResult, Level } from './types'

/** App-level operations on stored progress. Screens call these; games never do. */

export type Run =
  | { mode: 'daily'; day: string; slot: number }
  | { mode: 'free'; gameId: string }

export function runKey(run: Run): string {
  return run.mode === 'daily' ? `daily:${run.day}:${run.slot}` : `free:${run.gameId}`
}

const RESULTS_KEEP_DAYS = 400
const DAILY_KEEP_DAYS = 60

function pickerGames(games: readonly GameModule[] = GAMES): PickerGame[] {
  return games.map((g) => ({ id: g.id, category: g.category, kind: g.kind }))
}

export function currentLevel(gameId: string, state: AppState = getState()): Level {
  return state.levels[gameId]?.level ?? 1
}

/**
 * Returns today's session, creating and storing it on first call of the day.
 * Also tidies old data and turns yesterday's unfinished daily long puzzles into
 * free-play saves so nothing is lost.
 */
export function ensureDailySession(day: string = dayKey()): DailySession {
  const existing = getState().daily[day]
  const valid = existing && existing.slots.every((s) => getGame(s.gameId))
  if (valid && existing.slots.length > 0) return existing
  const next = updateState((s) => {
    housekeeping(s, day)
    s.daily[day] = { day, slots: pickDaily(day, pickerGames(), s.results) }
  })
  return next.daily[day]
}

function housekeeping(s: AppState, today: string): void {
  for (const key of Object.keys(s.daily)) {
    if (daysBetween(key, today) > DAILY_KEEP_DAYS) delete s.daily[key]
  }
  const cutoff = addDays(today, -RESULTS_KEEP_DAYS)
  s.results = s.results.filter((r) => r.day >= cutoff)
  for (const [key, saved] of Object.entries(s.inProgress)) {
    const m = key.match(/^daily:(\d{4}-\d{2}-\d{2}):\d+$/)
    if (m && m[1] !== today) {
      const freeKey = runKey({ mode: 'free', gameId: saved.gameId })
      if (!s.inProgress[freeKey]) s.inProgress[freeKey] = saved
      delete s.inProgress[key]
    }
  }
}

export function swapDaily(day: string, index: number): boolean {
  const session = ensureDailySession(day)
  const next = swapSlot(day, session.slots, index, pickerGames(), getState().results)
  if (!next) return false
  updateState((s) => {
    s.daily[day] = { day, slots: next }
    delete s.inProgress[runKey({ mode: 'daily', day, slot: index })]
  })
  return true
}

export function saveProgress(run: Run, entry: InProgress): void {
  updateState((s) => {
    s.inProgress[runKey(run)] = entry
  })
}

export function getProgress(run: Run): InProgress | undefined {
  return getState().inProgress[runKey(run)]
}

export function clearProgress(run: Run): void {
  updateState((s) => {
    delete s.inProgress[runKey(run)]
  })
}

export function markHowToSeen(gameId: string): void {
  if (getState().seenHowTo[gameId]) return
  updateState((s) => {
    s.seenHowTo[gameId] = true
  })
}

export interface RecordOutcome {
  record: PlayRecord
  /** Level change applied to the game's staircase (0 if the level played was not the current one). */
  change: -1 | 0 | 1
  levelAfter: Level
}

/**
 * Stores a finished game: appends the play record, advances the staircase
 * (only when the level played is the game's current level), marks the daily
 * slot done and clears any saved progress for the run.
 */
export function recordResult(
  run: Run,
  game: Pick<GameModule, 'id' | 'category' | 'kind'>,
  level: Level,
  result: GameResult,
  durationMs: number,
  now: Date = new Date(),
): RecordOutcome {
  const record: PlayRecord = {
    gameId: game.id,
    category: game.category,
    kind: game.kind,
    level,
    score: clamp01(result.score),
    completed: result.completed,
    durationMs: Math.max(0, Math.round(durationMs)),
    mistakes: result.mistakes,
    day: dayKey(now),
    at: now.getTime(),
    mode: run.mode,
  }
  let change: -1 | 0 | 1 = 0
  let levelAfter: Level = level
  updateState((s) => {
    s.results.push(record)
    const ls = s.levels[game.id] ?? initialLevelState()
    if (ls.level === level) {
      const step = applyScore(ls, record.score)
      s.levels[game.id] = step.state
      change = step.change
      levelAfter = step.state.level
    } else {
      levelAfter = ls.level
    }
    if (run.mode === 'daily') {
      const slot = s.daily[run.day]?.slots[run.slot]
      if (slot) {
        slot.done = true
        slot.score = record.score
        slot.durationMs = record.durationMs
      }
    }
    delete s.inProgress[runKey(run)]
  })
  return { record, change, levelAfter }
}

function clamp01(n: number): number {
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0
}
