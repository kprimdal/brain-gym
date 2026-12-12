import { PEERS } from './engine'
import type { SudokuPuzzle } from './generator'

/** Saved/resumable game state. Plain JSON. */
export interface SudokuState {
  v: 1
  level: number
  givens: string
  solution: string
  values: number[]
  /** Pencil marks as 9-bit masks. */
  notes: number[]
  notesMode: boolean
  showMistakes: boolean
  mistakes: number
  /** Wrong (cell, digit) pairs already counted, encoded cell * 10 + digit. */
  counted: number[]
  history: Change[][]
  /** Active play time inside the game, for scoring. */
  elapsedMs: number
}

/** One cell's previous contents, for undo. */
export type Change = [cell: number, value: number, notes: number]

const HISTORY_LIMIT = 300

export function newState(p: SudokuPuzzle): SudokuState {
  return {
    v: 1,
    level: p.level,
    givens: p.givens,
    solution: p.solution,
    values: [...p.givens].map(Number),
    notes: new Array(81).fill(0),
    notesMode: false,
    showMistakes: false,
    mistakes: 0,
    counted: [],
    history: [],
    elapsedMs: 0,
  }
}

export function isGiven(s: SudokuState, i: number): boolean {
  return s.givens[i] !== '0'
}

export function isWrong(s: SudokuState, i: number): boolean {
  return s.values[i] !== 0 && !isGiven(s, i) && s.values[i] !== Number(s.solution[i])
}

export function isSolved(s: SudokuState): boolean {
  for (let i = 0; i < 81; i++) if (s.values[i] !== Number(s.solution[i])) return false
  return true
}

export function isFull(s: SudokuState): boolean {
  return s.values.every((v) => v !== 0)
}

/** How many of each digit are still to place (index 1..9). */
export function remaining(s: SudokuState): number[] {
  const out = new Array(10).fill(9)
  out[0] = 0
  for (const v of s.values) if (v) out[v]--
  return out
}

function clone(s: SudokuState): SudokuState {
  return { ...s, values: s.values.slice(), notes: s.notes.slice(), counted: s.counted.slice(), history: s.history.slice() }
}

function commit(s: SudokuState, changes: Change[]): SudokuState {
  if (changes.length === 0) return s
  s.history.push(changes)
  if (s.history.length > HISTORY_LIMIT) s.history.shift()
  return s
}

function countWrong(s: SudokuState): void {
  if (!s.showMistakes) return
  for (let i = 0; i < 81; i++) {
    if (!isWrong(s, i)) continue
    const code = i * 10 + s.values[i]
    if (!s.counted.includes(code)) {
      s.counted.push(code)
      s.mistakes++
    }
  }
}

/** Digit input on a cell: places a digit, clears it if already there, or toggles a note in notes mode. */
export function input(state: SudokuState, i: number, d: number): SudokuState {
  if (isGiven(state, i)) return state
  const s = clone(state)
  const changes: Change[] = []
  if (s.notesMode) {
    if (s.values[i]) return state
    changes.push([i, s.values[i], s.notes[i]])
    s.notes[i] ^= 1 << (d - 1)
    return commit(s, changes)
  }
  changes.push([i, s.values[i], s.notes[i]])
  if (s.values[i] === d) {
    s.values[i] = 0
    return commit(s, changes)
  }
  s.values[i] = d
  s.notes[i] = 0
  const bit = 1 << (d - 1)
  for (const p of PEERS[i]) {
    if (s.notes[p] & bit) {
      changes.push([p, s.values[p], s.notes[p]])
      s.notes[p] &= ~bit
    }
  }
  countWrong(s)
  return commit(s, changes)
}

export function erase(state: SudokuState, i: number): SudokuState {
  if (isGiven(state, i) || (!state.values[i] && !state.notes[i])) return state
  const s = clone(state)
  const changes: Change[] = [[i, s.values[i], s.notes[i]]]
  s.values[i] = 0
  s.notes[i] = 0
  return commit(s, changes)
}

export function undo(state: SudokuState): SudokuState {
  if (state.history.length === 0) return state
  const s = clone(state)
  const changes = s.history.pop()!
  for (let k = changes.length - 1; k >= 0; k--) {
    const [i, value, notes] = changes[k]
    s.values[i] = value
    s.notes[i] = notes
  }
  return s
}

export function toggleNotes(state: SudokuState): SudokuState {
  return { ...state, notesMode: !state.notesMode }
}

export function toggleMistakes(state: SudokuState): SudokuState {
  const s = clone(state)
  s.showMistakes = !s.showMistakes
  countWrong(s)
  return s
}

/** Target solve time per level (minutes); slower than this costs a little score. */
export const TARGET_MINUTES = [0, 6, 9, 12, 15, 18]

/**
 * Score for a solved puzzle: 1, minus 0.08 per mistake, minus up to 0.25 for
 * taking up to twice the target time. Never below 0.1 when solved.
 */
export function score(s: SudokuState, elapsedMs: number): number {
  const target = (TARGET_MINUTES[s.level] ?? 12) * 60000
  const over = Math.min(1, Math.max(0, elapsedMs / target - 1))
  return Math.max(0.1, 1 - 0.08 * s.mistakes - 0.25 * over)
}
