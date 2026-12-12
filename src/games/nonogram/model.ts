import { EMPTY, FILLED, lineClue, UNKNOWN, type NonogramPuzzle } from './generator'

export { EMPTY, FILLED, UNKNOWN }

/** Saved/resumable state. Plain JSON, includes the puzzle. */
export interface NonogramState {
  kind: 'nonogram'
  v: 1
  level: number
  rows: number
  cols: number
  solution: string
  rowClues: number[][]
  colClues: number[][]
  /** Per cell: UNKNOWN, FILLED or EMPTY (crossed). */
  cells: number[]
  mode: 'fill' | 'cross'
  zoom: boolean
  /** Top-left cell of the zoomed window. */
  view: [number, number]
  showMistakes: boolean
  mistakes: number
  /** Wrong (cell, state) pairs already counted, as cell * 3 + state. */
  counted: number[]
  history: Change[][]
  elapsedMs: number
}

export type Change = [cell: number, previous: number]

const HISTORY_LIMIT = 400

export function newState(p: NonogramPuzzle): NonogramState {
  return {
    kind: 'nonogram',
    v: 1,
    level: p.level,
    rows: p.rows,
    cols: p.cols,
    solution: p.solution,
    rowClues: p.rowClues,
    colClues: p.colClues,
    cells: new Array(p.rows * p.cols).fill(UNKNOWN),
    mode: 'fill',
    zoom: false,
    view: [0, 0],
    showMistakes: false,
    mistakes: 0,
    counted: [],
    history: [],
    elapsedMs: 0,
  }
}

export function isNonogramState(x: unknown): x is NonogramState {
  const s = x as NonogramState
  return !!s && typeof s === 'object' && s.kind === 'nonogram' && s.v === 1 && typeof s.solution === 'string' && Array.isArray(s.cells)
}

export function isWrong(s: NonogramState, i: number): boolean {
  const want = s.solution[i] === '1'
  return (s.cells[i] === FILLED && !want) || (s.cells[i] === EMPTY && want)
}

export function isSolved(s: NonogramState): boolean {
  for (let i = 0; i < s.cells.length; i++) if ((s.cells[i] === FILLED) !== (s.solution[i] === '1')) return false
  return true
}

/** Whether a row's (or column's) filled runs already match its clue. */
export function lineDone(s: NonogramState, dir: 'row' | 'col', k: number): boolean {
  const line = dir === 'row' ? s.cells.slice(k * s.cols, k * s.cols + s.cols) : Array.from({ length: s.rows }, (_, r) => s.cells[r * s.cols + k])
  const clue = dir === 'row' ? s.rowClues[k] : s.colClues[k]
  const got = lineClue(line)
  return got.length === clue.length && got.every((v, i) => v === clue[i])
}

function countWrong(s: NonogramState): void {
  if (!s.showMistakes) return
  for (let i = 0; i < s.cells.length; i++) {
    if (!isWrong(s, i)) continue
    const code = i * 3 + s.cells[i]
    if (!s.counted.includes(code)) {
      s.counted.push(code)
      s.mistakes++
    }
  }
}

/** What a stroke does, decided by the mode and the cell it starts on. */
export type Stroke = { set: number; only: number[] }

export function strokeFor(s: NonogramState, start: number): Stroke {
  const here = s.cells[start]
  const mark = s.mode === 'fill' ? FILLED : EMPTY
  // Starting on a cell already in the mode's state clears that state along the stroke.
  if (here === mark) return { set: UNKNOWN, only: [mark] }
  // Otherwise mark the start cell whatever it holds, and blank cells along the way.
  return { set: mark, only: [UNKNOWN, here] }
}

/** Cells of a straight stroke from a to b (locked to the row or column with the longer stretch). */
export function strokeCells(cols: number, a: number, b: number): number[] {
  const ar = Math.floor(a / cols)
  const ac = a % cols
  const br = Math.floor(b / cols)
  const bc = b % cols
  const out: number[] = []
  if (Math.abs(br - ar) > Math.abs(bc - ac)) {
    const step = br > ar ? 1 : -1
    for (let r = ar; r !== br + step; r += step) out.push(r * cols + ac)
  } else {
    const step = bc > ac ? 1 : bc < ac ? -1 : 1
    for (let c = ac; c !== bc + step; c += step) out.push(ar * cols + c)
  }
  return out
}

/** Applies a stroke over `cells` to the state the stroke started from. One undo step. */
export function applyStroke(base: NonogramState, stroke: Stroke, cells: number[]): NonogramState {
  const changes: Change[] = []
  const next = base.cells.slice()
  for (const i of cells) {
    if (!stroke.only.includes(base.cells[i]) || next[i] === stroke.set) continue
    changes.push([i, base.cells[i]])
    next[i] = stroke.set
  }
  if (changes.length === 0) return base
  const s: NonogramState = { ...base, cells: next, counted: base.counted.slice(), history: [...base.history, changes] }
  if (s.history.length > HISTORY_LIMIT) s.history.shift()
  countWrong(s)
  return s
}

export function undo(state: NonogramState): NonogramState {
  if (state.history.length === 0) return state
  const history = state.history.slice()
  const changes = history.pop()!
  const cells = state.cells.slice()
  for (let k = changes.length - 1; k >= 0; k--) cells[changes[k][0]] = changes[k][1]
  return { ...state, cells, history }
}

export function setMode(state: NonogramState, mode: 'fill' | 'cross'): NonogramState {
  return state.mode === mode ? state : { ...state, mode }
}

export function toggleMistakes(state: NonogramState): NonogramState {
  const s = { ...state, counted: state.counted.slice(), showMistakes: !state.showMistakes }
  countWrong(s)
  return s
}

/** Zoomed window size for a grid, or 0 when the whole grid fits comfortably. */
export function windowSize(n: number): number {
  return n >= 12 ? 8 : 0
}

export function setView(state: NonogramState, r: number, c: number): NonogramState {
  const w = windowSize(Math.max(state.rows, state.cols))
  const vr = Math.max(0, Math.min(state.rows - w, r))
  const vc = Math.max(0, Math.min(state.cols - w, c))
  return vr === state.view[0] && vc === state.view[1] ? state : { ...state, view: [vr, vc] }
}

export const TARGET_MINUTES = [0, 1.5, 4, 7, 11, 18]

export function timeScore(elapsedMs: number, targetMs: number): number {
  const r = elapsedMs / targetMs
  if (r <= 0.7) return 1
  if (r <= 1) return 1 - (0.15 * (r - 0.7)) / 0.3
  if (r <= 2) return 0.85 - 0.35 * (r - 1)
  if (r <= 3) return 0.5 - 0.25 * (r - 2)
  return 0.25
}

/** 1 when quick, 0.85 at the target time, 0.5 at twice it; minus 0.08 per mistake shown. At least 0.1 when solved. */
export function score(s: NonogramState, elapsedMs: number): number {
  const target = (TARGET_MINUTES[s.level] ?? 7) * 60000
  return Math.max(0.1, Math.min(1, timeScore(elapsedMs, target) - 0.08 * s.mistakes))
}
