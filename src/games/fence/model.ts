import { geometry, isValidLoop, type LoopPuzzle } from './engine'

/** Player edge marks. */
export const EMPTY = 0
export const LINE = 1
export const CROSS = 2

export interface FenceState {
  v: 1
  puzzle: LoopPuzzle
  /** Per edge: EMPTY, LINE or CROSS. */
  marks: number[]
  /** Earlier boards, as digit strings, newest last. */
  history: string[]
  check: boolean
  mistakes: number
  elapsedMs: number
}

const MAX_HISTORY = 300

export function newState(puzzle: LoopPuzzle): FenceState {
  const g = geometry(puzzle.rows, puzzle.cols)
  return { v: 1, puzzle, marks: new Array(g.edges).fill(EMPTY), history: [], check: false, mistakes: 0, elapsedMs: 0 }
}

export function isFenceState(x: unknown): x is FenceState {
  if (!x || typeof x !== 'object') return false
  const s = x as FenceState
  return s.v === 1 && !!s.puzzle && Array.isArray(s.marks) && Array.isArray(s.puzzle.clues) && typeof s.puzzle.solution === 'string'
}

/** Line, cross, empty, line... */
export const nextMark = (m: number) => (m + 1) % 3

export function isWrong(s: FenceState, e: number): boolean {
  const m = s.marks[e]
  if (m === EMPTY) return false
  return (m === LINE) !== (s.puzzle.solution[e] === '1')
}

function wrongCount(s: FenceState, marks: number[]): number {
  let n = 0
  for (let e = 0; e < marks.length; e++) {
    if (marks[e] !== EMPTY && (marks[e] === LINE) !== (s.puzzle.solution[e] === '1')) n++
  }
  return n
}

/** Starts a stroke: remembers the board for undo. */
export function beginStroke(s: FenceState): FenceState {
  const history = s.history.concat(s.marks.join(''))
  if (history.length > MAX_HISTORY) history.shift()
  return { ...s, history }
}

/** Sets one edge. While Check is on, each newly wrong mark counts as a mistake. */
export function setMark(s: FenceState, e: number, mark: number): FenceState {
  if (s.marks[e] === mark) return s
  const marks = s.marks.slice()
  marks[e] = mark
  const next = { ...s, marks }
  if (s.check && isWrong(next, e) && !isWrong(s, e)) next.mistakes = s.mistakes + 1
  return next
}

export function undo(s: FenceState): FenceState {
  if (!s.history.length) return s
  const prev = s.history[s.history.length - 1]
  return { ...s, marks: Array.from(prev, Number), history: s.history.slice(0, -1) }
}

export function clear(s: FenceState): FenceState {
  if (s.marks.every((m) => m === EMPTY)) return s
  return { ...beginStroke(s), marks: s.marks.map(() => EMPTY) }
}

/** Turning Check on counts the wrong marks it reveals. */
export function toggleCheck(s: FenceState): FenceState {
  if (s.check) return { ...s, check: false }
  return { ...s, check: true, mistakes: s.mistakes + wrongCount(s, s.marks) }
}

export function isSolved(s: FenceState): boolean {
  const g = geometry(s.puzzle.rows, s.puzzle.cols)
  const lines = s.marks.map((m) => (m === LINE ? 1 : 0))
  return isValidLoop(g, s.puzzle.clues, lines)
}

/** Target solve times by level, in minutes. */
export const TARGET_MIN: Record<number, number> = { 1: 3, 2: 5, 3: 8, 4: 12, 5: 18 }

/** 1 minus 0.08 per mistake shown, minus up to 0.25 for taking up to twice the target time. */
export function fenceScore(level: number, mistakes: number, elapsedMs: number): number {
  const target = (TARGET_MIN[level] ?? TARGET_MIN[1]) * 60_000
  const over = Math.min(1, Math.max(0, elapsedMs / target - 1))
  return Math.max(0, Math.min(1, 1 - 0.08 * mistakes - 0.25 * over))
}
