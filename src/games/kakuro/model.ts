import { runsOf, type KakuroPuzzle } from './generator'

/** Saved/resumable state. Plain JSON, includes the puzzle. */
export interface KakuroState {
  kind: 'kakuro'
  v: 1
  level: number
  size: number
  solution: number[]
  clues: [number, number][]
  values: number[]
  /** Pencil marks as 9-bit masks. */
  notes: number[]
  notesMode: boolean
  showMistakes: boolean
  mistakes: number
  /** Wrong (cell, digit) pairs already counted, as cell * 10 + digit. */
  counted: number[]
  history: Change[][]
  elapsedMs: number
}

export type Change = [cell: number, value: number, notes: number]

const HISTORY_LIMIT = 400

export function newState(p: KakuroPuzzle): KakuroState {
  const n = p.size * p.size
  return {
    kind: 'kakuro',
    v: 1,
    level: p.level,
    size: p.size,
    solution: p.solution.slice(),
    clues: p.clues.map((c) => [c[0], c[1]] as [number, number]),
    values: new Array(n).fill(0),
    notes: new Array(n).fill(0),
    notesMode: false,
    showMistakes: false,
    mistakes: 0,
    counted: [],
    history: [],
    elapsedMs: 0,
  }
}

export function isKakuroState(x: unknown): x is KakuroState {
  const s = x as KakuroState
  return !!s && typeof s === 'object' && s.kind === 'kakuro' && s.v === 1 && Array.isArray(s.solution) && Array.isArray(s.values)
}

export const isWhite = (s: Pick<KakuroState, 'solution'>, i: number) => s.solution[i] > 0

export function isWrong(s: KakuroState, i: number): boolean {
  return s.values[i] !== 0 && s.values[i] !== s.solution[i]
}

export function isSolved(s: KakuroState): boolean {
  return s.solution.every((d, i) => d === 0 || s.values[i] === d)
}

export function isFull(s: KakuroState): boolean {
  return s.solution.every((d, i) => d === 0 || s.values[i] !== 0)
}

/** Cells sharing a run with each cell. */
export function peersOf(s: Pick<KakuroState, 'size' | 'solution'>): number[][] {
  const out: number[][] = s.solution.map(() => [])
  for (const run of runsOf(s)) for (const i of run.cells) for (const j of run.cells) if (i !== j) out[i].push(j)
  return out
}

function clone(s: KakuroState): KakuroState {
  return { ...s, values: s.values.slice(), notes: s.notes.slice(), counted: s.counted.slice(), history: s.history.slice() }
}

function commit(s: KakuroState, changes: Change[]): KakuroState {
  if (changes.length === 0) return s
  s.history.push(changes)
  if (s.history.length > HISTORY_LIMIT) s.history.shift()
  return s
}

function countWrong(s: KakuroState): void {
  if (!s.showMistakes) return
  for (let i = 0; i < s.values.length; i++) {
    if (!isWrong(s, i)) continue
    const code = i * 10 + s.values[i]
    if (!s.counted.includes(code)) {
      s.counted.push(code)
      s.mistakes++
    }
  }
}

/** Digit on a white cell: place, clear if already there, or toggle a note in notes mode. */
export function input(state: KakuroState, i: number, d: number, peers: number[][]): KakuroState {
  if (!isWhite(state, i)) return state
  const s = clone(state)
  const changes: Change[] = [[i, s.values[i], s.notes[i]]]
  if (s.notesMode) {
    if (s.values[i]) return state
    s.notes[i] ^= 1 << (d - 1)
    return commit(s, changes)
  }
  if (s.values[i] === d) {
    s.values[i] = 0
    return commit(s, changes)
  }
  s.values[i] = d
  s.notes[i] = 0
  const bit = 1 << (d - 1)
  for (const p of peers[i]) {
    if (s.notes[p] & bit) {
      changes.push([p, s.values[p], s.notes[p]])
      s.notes[p] &= ~bit
    }
  }
  countWrong(s)
  return commit(s, changes)
}

export function erase(state: KakuroState, i: number): KakuroState {
  if (!isWhite(state, i) || (!state.values[i] && !state.notes[i])) return state
  const s = clone(state)
  const changes: Change[] = [[i, s.values[i], s.notes[i]]]
  s.values[i] = 0
  s.notes[i] = 0
  return commit(s, changes)
}

export function undo(state: KakuroState): KakuroState {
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

export function toggleNotes(state: KakuroState): KakuroState {
  return { ...state, notesMode: !state.notesMode }
}

export function toggleMistakes(state: KakuroState): KakuroState {
  const s = clone(state)
  s.showMistakes = !s.showMistakes
  countWrong(s)
  return s
}

/** Cells of a run whose digits repeat (shown without Check: it is a rule, not the answer). */
export function clashes(s: KakuroState, peers: number[][]): Set<number> {
  const out = new Set<number>()
  s.values.forEach((v, i) => {
    if (v && peers[i].some((p) => s.values[p] === v)) out.add(i)
  })
  return out
}

export const TARGET_MINUTES = [0, 4, 7, 10, 14, 19]

export function timeScore(elapsedMs: number, targetMs: number): number {
  const r = elapsedMs / targetMs
  if (r <= 0.7) return 1
  if (r <= 1) return 1 - (0.15 * (r - 0.7)) / 0.3
  if (r <= 2) return 0.85 - 0.35 * (r - 1)
  if (r <= 3) return 0.5 - 0.25 * (r - 2)
  return 0.25
}

/** 1 when quick, 0.85 at the target time, 0.5 at twice it; minus 0.08 per mistake shown. At least 0.1 when solved. */
export function score(s: KakuroState, elapsedMs: number): number {
  const target = (TARGET_MINUTES[s.level] ?? 10) * 60000
  return Math.max(0.1, Math.min(1, timeScore(elapsedMs, target) - 0.08 * s.mistakes))
}
