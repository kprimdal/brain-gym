import { extent, flipped, orient, turned, type SnugPuzzle, type XY } from './generator'

export interface Placement {
  /** Orientation 0..7. */
  o: number
  /** Top-left cell on the board, or null while in the tray. */
  at: XY | null
}

export interface SnugState {
  v: 1
  puzzle: SnugPuzzle
  place: Placement[]
  /** Earlier placements as JSON, newest last. */
  history: string[]
  elapsedMs: number
}

const MAX_HISTORY = 200

export function newState(puzzle: SnugPuzzle): SnugState {
  return { v: 1, puzzle, place: puzzle.start.map((o) => ({ o, at: null })), history: [], elapsedMs: 0 }
}

export function isSnugState(x: unknown): x is SnugState {
  if (!x || typeof x !== 'object') return false
  const s = x as SnugState
  return s.v === 1 && !!s.puzzle && Array.isArray(s.place) && Array.isArray(s.puzzle.pieces) && s.place.length === s.puzzle.pieces.length
}

export function shapeOf(s: SnugState, i: number, o = s.place[i].o): XY[] {
  return orient(s.puzzle.pieces[i].cells, o)
}

/** Board occupancy: piece index per cell, -1 empty. `skip` leaves one piece out. */
export function occupancy(s: SnugState, skip = -1): Int16Array {
  const n = s.puzzle.size
  const grid = new Int16Array(n * n).fill(-1)
  s.place.forEach((p, i) => {
    if (!p.at || i === skip) return
    for (const [x, y] of shapeOf(s, i)) grid[(p.at[1] + y) * n + p.at[0] + x] = i
  })
  return grid
}

/** Whether piece i in orientation o fits with its top-left at `at`. */
export function fits(s: SnugState, i: number, o: number, at: XY): boolean {
  const n = s.puzzle.size
  const grid = occupancy(s, i)
  for (const [x, y] of orient(s.puzzle.pieces[i].cells, o)) {
    const cx = at[0] + x
    const cy = at[1] + y
    if (cx < 0 || cy < 0 || cx >= n || cy >= n || grid[cy * n + cx] !== -1) return false
  }
  return true
}

function record(s: SnugState, place: Placement[]): SnugState {
  const history = s.history.concat(JSON.stringify(s.place))
  if (history.length > MAX_HISTORY) history.shift()
  return { ...s, place, history }
}

function withPiece(s: SnugState, i: number, p: Placement): SnugState {
  const cur = s.place[i]
  if (cur.o === p.o && (cur.at === p.at || (cur.at && p.at && cur.at[0] === p.at[0] && cur.at[1] === p.at[1]))) return s
  const place = s.place.slice()
  place[i] = p
  return record(s, place)
}

export function placeAt(s: SnugState, i: number, at: XY): SnugState {
  if (!fits(s, i, s.place[i].o, at)) return s
  return withPiece(s, i, { o: s.place[i].o, at })
}

export function toTray(s: SnugState, i: number): SnugState {
  return withPiece(s, i, { o: s.place[i].o, at: null })
}

/**
 * Turns or flips a piece. In the tray that always works. On the board the
 * piece pivots on `pivot` (an index into its cells, default the first) and
 * may shift by one cell to find room; if there is none it stays as it was.
 */
export function reorient(s: SnugState, i: number, kind: 'turn' | 'flip', pivot = 0): { state: SnugState; blocked: boolean } {
  const p = s.place[i]
  const o = kind === 'turn' ? turned(p.o) : flipped(p.o)
  if (!p.at) return { state: withPiece(s, i, { o, at: null }), blocked: false }
  const before = shapeOf(s, i, p.o)[pivot]
  const after = orient(s.puzzle.pieces[i].cells, o)[pivot]
  const bx = p.at[0] + before[0] - after[0]
  const by = p.at[1] + before[1] - after[1]
  const shifts: XY[] = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]
  for (const [dx, dy] of shifts) {
    const at: XY = [bx + dx, by + dy]
    if (fits(s, i, o, at)) return { state: withPiece(s, i, { o, at }), blocked: false }
  }
  return { state: s, blocked: true }
}

export function clearBoard(s: SnugState): SnugState {
  if (s.place.every((p) => !p.at)) return s
  return record(
    s,
    s.place.map((p) => ({ o: p.o, at: null })),
  )
}

export function undo(s: SnugState): SnugState {
  if (!s.history.length) return s
  return { ...s, place: JSON.parse(s.history[s.history.length - 1]), history: s.history.slice(0, -1) }
}

export function isSolved(s: SnugState): boolean {
  if (!s.place.every((p) => p.at)) return false
  const grid = occupancy(s)
  let covered = 0
  for (const v of grid) if (v >= 0) covered++
  const area = s.puzzle.pieces.reduce((n, p) => n + p.cells.length, 0)
  return covered === s.puzzle.size ** 2 && area === covered
}

/** Largest side over every piece, used to scale the tray. */
export function maxExtent(s: SnugState): number {
  let m = 1
  for (const p of s.puzzle.pieces) {
    const { w, h } = extent(p.cells)
    m = Math.max(m, w, h)
  }
  return m
}

/** Target fill times by level, in minutes. */
export const TARGET_MIN: Record<number, number> = { 1: 1.5, 2: 3, 3: 6, 4: 10, 5: 15 }

/**
 * Full marks up to the target time, then down: 0.7 at twice the target,
 * 0.45 at three times, 0.35 from four times on.
 */
export function snugScore(level: number, elapsedMs: number): number {
  const over = elapsedMs / ((TARGET_MIN[level] ?? TARGET_MIN[1]) * 60_000)
  const seg = (a: number) => Math.min(1, Math.max(0, over - a))
  return Math.max(0, 1 - 0.3 * seg(1) - 0.25 * seg(2) - 0.1 * seg(3))
}
