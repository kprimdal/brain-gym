import * as SM from '../sudoku/model'
import type { Cage, KillerPuzzle } from './generator'

/**
 * Saved state. The board part is the sudoku game's state (values, notes,
 * history, checker), so its move functions are reused as they are; the cages
 * ride along (every sudoku move copies the state with a spread).
 */
export interface KillerState extends SM.SudokuState {
  kind: 'killer'
  cages: Cage[]
}

export function newState(p: KillerPuzzle): KillerState {
  const base = SM.newState({ givens: p.givens, solution: p.solution, level: p.level, tier: p.level, clues: 0 })
  return { ...base, kind: 'killer', cages: p.cages }
}

export function isKillerState(x: unknown): x is KillerState {
  const s = x as KillerState
  return !!s && typeof s === 'object' && s.kind === 'killer' && s.v === 1 && Array.isArray(s.cages) && typeof s.solution === 'string'
}

// Sudoku moves keep extra fields (they copy with a spread), so the casts are safe.
export const input = (s: KillerState, i: number, d: number) => SM.input(s, i, d) as KillerState
export const erase = (s: KillerState, i: number) => SM.erase(s, i) as KillerState
export const undo = (s: KillerState) => SM.undo(s) as KillerState
export const toggleNotes = (s: KillerState) => SM.toggleNotes(s) as KillerState
export const toggleMistakes = (s: KillerState) => SM.toggleMistakes(s) as KillerState
export const { isGiven, isWrong, isSolved, isFull, remaining } = SM

/** For each cell: index of its cage. */
export function cageIndex(cages: Cage[]): number[] {
  const out = new Array<number>(81).fill(-1)
  cages.forEach((c, k) => c.cells.forEach((i) => (out[i] = k)))
  return out
}

/** A colour slot 0..3 per cage so neighbouring cages differ (cage maps are planar, so four always do). */
export function cageColours(cages: Cage[]): number[] {
  const of = cageIndex(cages)
  const adj: Set<number>[] = cages.map(() => new Set<number>())
  for (let i = 0; i < 81; i++) {
    for (const nb of [i % 9 < 8 ? i + 1 : -1, i < 72 ? i + 9 : -1]) {
      if (nb >= 0 && of[nb] !== of[i]) {
        adj[of[i]].add(of[nb])
        adj[of[nb]].add(of[i])
      }
    }
  }
  const colours = new Array<number>(cages.length).fill(-1)
  const order = cages.map((_, k) => k).sort((a, b) => adj[b].size - adj[a].size || a - b)
  const place = (k: number): boolean => {
    if (k === order.length) return true
    const node = order[k]
    for (let col = 0; col < 4; col++) {
      let free = true
      for (const nb of adj[node]) if (colours[nb] === col) free = false
      if (!free) continue
      colours[node] = col
      if (place(k + 1)) return true
    }
    colours[node] = -1
    return false
  }
  if (!place(0)) for (let k = 0; k < colours.length; k++) if (colours[k] < 0) colours[k] = k % 4
  return colours
}

/** Target solve time per level, minutes. */
export const TARGET_MINUTES = [0, 8, 12, 16, 20, 26]

/**
 * 1 at well under target, 0.85 at the target, 0.5 at twice it, then easing to
 * 0.25. A good solve at the right level lands around 0.8 to 0.9.
 */
export function timeScore(elapsedMs: number, targetMs: number): number {
  const r = elapsedMs / targetMs
  if (r <= 0.7) return 1
  if (r <= 1) return 1 - (0.15 * (r - 0.7)) / 0.3
  if (r <= 2) return 0.85 - 0.35 * (r - 1)
  if (r <= 3) return 0.5 - 0.25 * (r - 2)
  return 0.25
}

/** Time score minus 0.08 per mistake shown by Check. Never below 0.1 when solved. */
export function score(s: KillerState, elapsedMs: number): number {
  const target = (TARGET_MINUTES[s.level] ?? 16) * 60000
  return Math.max(0.1, Math.min(1, timeScore(elapsedMs, target) - 0.08 * s.mistakes))
}
