import type { FutoshikiPuzzle } from './generator'

/** Board state. A drill, so nothing is saved; kept as plain data anyway for tests. */
export interface FutoshikiState {
  level: number
  n: number
  givens: number[]
  solution: number[]
  signs: [number, number][]
  values: number[]
  notes: number[]
  notesMode: boolean
  /** Placements that broke a rule (repeat in a line or a sign the wrong way). */
  mistakes: number
  history: Change[][]
}

export type Change = [cell: number, value: number, notes: number]

export function newState(p: FutoshikiPuzzle): FutoshikiState {
  return {
    level: p.level,
    n: p.n,
    givens: p.givens.slice(),
    solution: p.solution.slice(),
    signs: p.signs.map((s) => [s[0], s[1]] as [number, number]),
    values: p.givens.slice(),
    notes: new Array(p.n * p.n).fill(0),
    notesMode: false,
    mistakes: 0,
    history: [],
  }
}

export const isGiven = (s: FutoshikiState, i: number) => s.givens[i] !== 0

export function peersOf(n: number, i: number): number[] {
  const r = Math.floor(i / n)
  const c = i % n
  const out: number[] = []
  for (let k = 0; k < n; k++) {
    if (k !== c) out.push(r * n + k)
    if (k !== r) out.push(k * n + c)
  }
  return out
}

/** Cells breaking a rule right now, and signs pointing the wrong way (by index). */
export function conflicts(s: FutoshikiState): { cells: Set<number>; signs: Set<number> } {
  const cells = new Set<number>()
  const signs = new Set<number>()
  for (let i = 0; i < s.values.length; i++) {
    const v = s.values[i]
    if (v && peersOf(s.n, i).some((p) => s.values[p] === v)) cells.add(i)
  }
  s.signs.forEach(([a, b], k) => {
    if (s.values[a] && s.values[b] && s.values[a] >= s.values[b]) {
      signs.add(k)
      cells.add(a)
      cells.add(b)
    }
  })
  return { cells, signs }
}

export function isSolved(s: FutoshikiState): boolean {
  return s.values.every((v, i) => v === s.solution[i])
}

export function isFull(s: FutoshikiState): boolean {
  return s.values.every((v) => v !== 0)
}

function clone(s: FutoshikiState): FutoshikiState {
  return { ...s, values: s.values.slice(), notes: s.notes.slice(), history: s.history.slice() }
}

export function input(state: FutoshikiState, i: number, d: number): FutoshikiState {
  if (isGiven(state, i) || d < 1 || d > state.n) return state
  const s = clone(state)
  const changes: Change[] = [[i, s.values[i], s.notes[i]]]
  if (s.notesMode) {
    if (s.values[i]) return state
    s.notes[i] ^= 1 << (d - 1)
    s.history.push(changes)
    return s
  }
  if (s.values[i] === d) {
    s.values[i] = 0
    s.history.push(changes)
    return s
  }
  const before = conflicts(s).cells.size
  s.values[i] = d
  s.notes[i] = 0
  const bit = 1 << (d - 1)
  for (const p of peersOf(s.n, i)) {
    if (s.notes[p] & bit) {
      changes.push([p, s.values[p], s.notes[p]])
      s.notes[p] &= ~bit
    }
  }
  const after = conflicts(s)
  if (after.cells.has(i) && after.cells.size > before) s.mistakes++
  s.history.push(changes)
  return s
}

export function erase(state: FutoshikiState, i: number): FutoshikiState {
  if (isGiven(state, i) || (!state.values[i] && !state.notes[i])) return state
  const s = clone(state)
  s.history.push([[i, s.values[i], s.notes[i]]])
  s.values[i] = 0
  s.notes[i] = 0
  return s
}

export function undo(state: FutoshikiState): FutoshikiState {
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

export function toggleNotes(state: FutoshikiState): FutoshikiState {
  return { ...state, notesMode: !state.notesMode }
}

/** Target times per level, seconds. */
export const TARGET_SECONDS = [0, 90, 120, 180, 240, 330]

export function timeScore(elapsedMs: number, targetMs: number): number {
  const r = elapsedMs / targetMs
  if (r <= 0.7) return 1
  if (r <= 1) return 1 - (0.15 * (r - 0.7)) / 0.3
  if (r <= 2) return 0.85 - 0.35 * (r - 1)
  if (r <= 3) return 0.5 - 0.25 * (r - 2)
  return 0.25
}

/** 1 when quick, 0.85 at the target time, 0.5 at twice it; minus 0.05 per rule-breaking placement. At least 0.1. */
export function score(level: number, elapsedMs: number, mistakes: number): number {
  const target = (TARGET_SECONDS[level] ?? 180) * 1000
  return Math.max(0.1, Math.min(1, timeScore(elapsedMs, target) - 0.05 * mistakes))
}
