import type { Rng } from '../../lib/rng'

/**
 * Loop puzzle engine: grid geometry, a deduction solver, a counting solver and
 * the generator.
 *
 * Grid of R x C cells, (R+1) x (C+1) dots. Edge indices: horizontal edges
 * first, h(r, c) = r*C + c for r in 0..R, c in 0..C-1 (from dot (r,c) to
 * (r,c+1)); then vertical edges v(r, c) = H + r*(C+1) + c for r in 0..R-1,
 * c in 0..C (from dot (r,c) to (r+1,c)).
 */

export interface Geometry {
  rows: number
  cols: number
  edges: number
  dots: number
  /** Edge -> its two dots. */
  ends: Int16Array
  /** Dot -> up to 4 edges (-1 = none). */
  dotEdges: Int16Array
  /** Cell -> top, bottom, left, right edge. */
  cellEdges: Int16Array
  /** Edge -> up to 2 cells (-1 = none). */
  edgeCells: Int16Array
}

const geoCache = new Map<string, Geometry>()

export function geometry(rows: number, cols: number): Geometry {
  const k = `${rows}x${cols}`
  const hit = geoCache.get(k)
  if (hit) return hit
  const H = (rows + 1) * cols
  const edges = H + rows * (cols + 1)
  const dots = (rows + 1) * (cols + 1)
  const ends = new Int16Array(edges * 2)
  const dotEdges = new Int16Array(dots * 4).fill(-1)
  const cellEdges = new Int16Array(rows * cols * 4)
  const edgeCells = new Int16Array(edges * 2).fill(-1)
  const dot = (r: number, c: number) => r * (cols + 1) + c
  const addDotEdge = (d: number, e: number) => {
    for (let i = 0; i < 4; i++)
      if (dotEdges[d * 4 + i] === -1) {
        dotEdges[d * 4 + i] = e
        return
      }
  }
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c < cols; c++) {
      const e = r * cols + c
      ends[e * 2] = dot(r, c)
      ends[e * 2 + 1] = dot(r, c + 1)
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c <= cols; c++) {
      const e = H + r * (cols + 1) + c
      ends[e * 2] = dot(r, c)
      ends[e * 2 + 1] = dot(r + 1, c)
    }
  for (let e = 0; e < edges; e++) {
    addDotEdge(ends[e * 2], e)
    addDotEdge(ends[e * 2 + 1], e)
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cell = r * cols + c
      const es = [r * cols + c, (r + 1) * cols + c, H + r * (cols + 1) + c, H + r * (cols + 1) + c + 1]
      es.forEach((e, i) => {
        cellEdges[cell * 4 + i] = e
        if (edgeCells[e * 2] === -1) edgeCells[e * 2] = cell
        else edgeCells[e * 2 + 1] = cell
      })
    }
  const g = { rows, cols, edges, dots, ends, dotEdges, cellEdges, edgeCells }
  geoCache.set(k, g)
  return g
}

export const hEdge = (g: Geometry, r: number, c: number) => r * g.cols + c
export const vEdge = (g: Geometry, r: number, c: number) => (g.rows + 1) * g.cols + r * (g.cols + 1) + c

// ---------- solver state ----------

const UNK = 0
const ON = 1
const OFF = -1

interface State {
  e: Int8Array
  dOn: Int8Array
  dUnk: Int8Array
  cOn: Int8Array
  cUnk: Int8Array
  /** For a dot at the end of a path: the dot at the other end. */
  end: Int16Array
  /** For a dot at the end of a path: number of edges in that path. */
  len: Int16Array
  on: number
  unknown: number
  closed: boolean
  /** Path ends whose loop-closing edge is still allowed. */
  open: number[]
}

function initState(g: Geometry): State {
  const dUnk = new Int8Array(g.dots)
  for (let d = 0; d < g.dots; d++) for (let i = 0; i < 4; i++) if (g.dotEdges[d * 4 + i] >= 0) dUnk[d]++
  return {
    e: new Int8Array(g.edges),
    dOn: new Int8Array(g.dots),
    dUnk,
    cOn: new Int8Array(g.rows * g.cols),
    cUnk: new Int8Array(g.rows * g.cols).fill(4),
    end: new Int16Array(g.dots),
    len: new Int16Array(g.dots),
    on: 0,
    unknown: g.edges,
    closed: false,
    open: [],
  }
}

/** Copies `src` into `dst` without allocating. */
function copyInto(dst: State, src: State): State {
  dst.e.set(src.e)
  dst.dOn.set(src.dOn)
  dst.dUnk.set(src.dUnk)
  dst.cOn.set(src.cOn)
  dst.cUnk.set(src.cUnk)
  dst.end.set(src.end)
  dst.len.set(src.len)
  dst.on = src.on
  dst.unknown = src.unknown
  dst.closed = src.closed
  dst.open = src.open.slice()
  return dst
}

function clone(s: State): State {
  return {
    e: s.e.slice(),
    dOn: s.dOn.slice(),
    dUnk: s.dUnk.slice(),
    cOn: s.cOn.slice(),
    cUnk: s.cUnk.slice(),
    end: s.end.slice(),
    len: s.len.slice(),
    on: s.on,
    unknown: s.unknown,
    closed: s.closed,
    open: s.open.slice(),
  }
}

class Solver {
  g: Geometry
  clues: Int8Array
  dq: number[] = []
  cq: number[] = []
  /** Path ends whose closing edge must be checked. */
  lq: number[] = []
  /** Look-ahead trials made, a deterministic measure of effort. */
  work = 0
  constructor(g: Geometry, clues: ArrayLike<number>) {
    this.g = g
    this.clues = Int8Array.from(clues)
  }

  /** Assign an edge. Returns false on a contradiction. */
  set(s: State, e: number, v: number): boolean {
    const cur = s.e[e]
    if (cur === v) return true
    if (cur !== UNK) return false
    const g = this.g
    if (v === ON && s.closed) return false
    s.e[e] = v
    s.unknown--
    const a = g.ends[e * 2]
    const b = g.ends[e * 2 + 1]
    s.dUnk[a]--
    s.dUnk[b]--
    const c1 = g.edgeCells[e * 2]
    const c2 = g.edgeCells[e * 2 + 1]
    if (c1 >= 0) s.cUnk[c1]--
    if (c2 >= 0) s.cUnk[c2]--
    if (v === ON) {
      if (s.dOn[a] >= 2 || s.dOn[b] >= 2) return false
      const ea = s.dOn[a] === 0 ? a : s.end[a]
      const eb = s.dOn[b] === 0 ? b : s.end[b]
      const la = s.dOn[a] === 0 ? 0 : s.len[a]
      const lb = s.dOn[b] === 0 ? 0 : s.len[b]
      s.dOn[a]++
      s.dOn[b]++
      s.on++
      if (c1 >= 0) s.cOn[c1]++
      if (c2 >= 0) s.cOn[c2]++
      if (ea === b) {
        // Closing a loop: only allowed if it holds every line drawn so far.
        if (s.on !== la + 1) return false
        s.closed = true
      } else {
        const n = la + lb + 1
        s.end[ea] = eb
        s.end[eb] = ea
        s.len[ea] = n
        s.len[eb] = n
        this.lq.push(ea)
      }
    }
    this.dq.push(a, b)
    if (c1 >= 0) this.cq.push(c1)
    if (c2 >= 0) this.cq.push(c2)
    return true
  }

  checkDot(s: State, d: number): boolean {
    const on = s.dOn[d]
    const unk = s.dUnk[d]
    if (unk === 0) return on === 0 || on === 2
    const g = this.g
    let fill: number
    if (on === 2) fill = OFF
    else if (on === 1 && unk === 1) fill = ON
    else if (on === 0 && unk === 1) fill = OFF
    else if (on === 1 && s.closed) return false
    else return true
    for (let i = 0; i < 4; i++) {
      const e = g.dotEdges[d * 4 + i]
      if (e >= 0 && s.e[e] === UNK && !this.set(s, e, fill)) return false
    }
    return true
  }

  checkCell(s: State, c: number): boolean {
    const k = this.clues[c]
    if (k < 0) return true
    const on = s.cOn[c]
    const unk = s.cUnk[c]
    if (on > k || on + unk < k) return false
    if (unk === 0) return true
    let fill: number
    if (on === k) fill = OFF
    else if (on + unk === k) fill = ON
    else return true
    const g = this.g
    for (let i = 0; i < 4; i++) {
      const e = g.cellEdges[c * 4 + i]
      if (s.e[e] === UNK && !this.set(s, e, fill)) return false
    }
    return true
  }

  /**
   * Forbid edges that would close a loop too early. Only path ends that
   * changed are checked, plus ends whose closing edge was still allowed
   * (it stays allowed only while that path holds every line).
   */
  checkLoops(s: State): boolean {
    const g = this.g
    const q = this.lq
    while (q.length) {
      const d = q.pop()!
      if (s.dOn[d] !== 1) continue
      const o = s.end[d]
      for (let i = 0; i < 4; i++) {
        const e = g.dotEdges[d * 4 + i]
        if (e < 0 || s.e[e] !== UNK) continue
        const other = g.ends[e * 2] === d ? g.ends[e * 2 + 1] : g.ends[e * 2]
        if (other !== o) continue
        if (s.on !== s.len[d]) {
          if (!this.set(s, e, OFF)) return false
        } else s.open.push(d)
      }
    }
    if (s.open.length) {
      const keep: number[] = []
      for (const d of s.open) {
        if (s.dOn[d] !== 1) continue
        if (s.on !== s.len[d]) q.push(d)
        else keep.push(d)
      }
      s.open = keep
      if (q.length) return this.checkLoops(s)
    }
    return true
  }

  propagate(s: State): boolean {
    for (;;) {
      while (this.dq.length || this.cq.length) {
        if (this.dq.length) {
          if (!this.checkDot(s, this.dq.pop()!)) return this.fail()
        } else if (!this.checkCell(s, this.cq.pop()!)) return this.fail()
      }
      if (!this.checkLoops(s)) return this.fail()
      if (!this.dq.length && !this.cq.length && !this.lq.length) return true
    }
  }

  fail(): false {
    this.dq.length = 0
    this.cq.length = 0
    this.lq.length = 0
    return false
  }

  start(): State | null {
    const s = initState(this.g)
    for (let d = 0; d < this.g.dots; d++) this.dq.push(d)
    for (let c = 0; c < this.clues.length; c++) this.cq.push(c)
    return this.propagate(s) ? s : null
  }

  assign(s: State, e: number, v: number): boolean {
    return this.set(s, e, v) ? this.propagate(s) : this.fail()
  }

  isSolved(s: State): boolean {
    return s.unknown === 0 && s.closed
  }
}

export type Technique = 'basic' | 'lookahead'

export interface DeduceResult {
  solved: boolean
  /** Edge solution as '0'/'1' per edge, when solved. */
  solution?: string
  /** True if solving needed at least one look-ahead step. */
  usedLookahead: boolean
}

/**
 * Solves by sound deduction only: local rules, plus (with 'lookahead') trying
 * each open edge one way and keeping the other if that leads to a
 * contradiction. Reaching a full loop this way proves the solution is unique.
 */
export function deduce(g: Geometry, clues: ArrayLike<number>, technique: Technique): DeduceResult {
  const sv = new Solver(g, clues)
  const s = sv.start()
  if (!s) return { solved: false, usedLookahead: false }
  let used = false
  if (technique === 'lookahead') {
    const t = clone(s)
    let progress = true
    while (!sv.isSolved(s) && progress) {
      progress = false
      for (let e = 0; e < g.edges && !sv.isSolved(s); e++) {
        if (s.e[e] !== UNK) continue
        for (const v of [ON, OFF]) {
          copyInto(t, s)
          sv.work++
          if (!sv.assign(t, e, v)) {
            if (!sv.assign(s, e, -v)) return { solved: false, usedLookahead: used }
            used = progress = true
            break
          }
        }
      }
    }
  }
  if (!sv.isSolved(s)) return { solved: false, usedLookahead: used }
  return { solved: true, usedLookahead: used, solution: Array.from(s.e, (v) => (v === ON ? '1' : '0')).join('') }
}

/** Counts solutions by search, up to `limit`. Returns -1 when the node budget runs out. */
export function countSolutions(g: Geometry, clues: ArrayLike<number>, limit = 2, budget = 200_000): number {
  const sv = new Solver(g, clues)
  const root = sv.start()
  if (!root) return 0
  let count = 0
  let nodes = 0
  const pick = (s: State): number => {
    // Continue a path where possible: fewest choices first.
    for (let d = 0; d < g.dots; d++) {
      if (s.dOn[d] === 1 && s.dUnk[d] > 0) {
        for (let i = 0; i < 4; i++) {
          const e = g.dotEdges[d * 4 + i]
          if (e >= 0 && s.e[e] === UNK) return e
        }
      }
    }
    for (let e = 0; e < g.edges; e++) if (s.e[e] === UNK) return e
    return -1
  }
  const walk = (s: State): boolean => {
    if (++nodes > budget) return false
    if (sv.isSolved(s)) {
      count++
      return count < limit
    }
    if (s.unknown === 0) return true
    const e = pick(s)
    for (const v of [ON, OFF]) {
      const t = clone(s)
      if (sv.assign(t, e, v) && !walk(t)) return false
    }
    return true
  }
  walk(root)
  if (nodes > budget) return -1
  return count
}

// ---------- validation for the player's board ----------

/** True when the given line set (1 = line) is one closed loop matching every clue. */
export function isValidLoop(g: Geometry, clues: ArrayLike<number>, lines: ArrayLike<number>): boolean {
  const deg = new Int8Array(g.dots)
  let total = 0
  let first = -1
  for (let e = 0; e < g.edges; e++)
    if (lines[e] === 1) {
      deg[g.ends[e * 2]]++
      deg[g.ends[e * 2 + 1]]++
      total++
      if (first < 0) first = e
    }
  if (total === 0) return false
  for (let d = 0; d < g.dots; d++) if (deg[d] !== 0 && deg[d] !== 2) return false
  for (let c = 0; c < g.rows * g.cols; c++) {
    if (clues[c] < 0) continue
    let n = 0
    for (let i = 0; i < 4; i++) if (lines[g.cellEdges[c * 4 + i]] === 1) n++
    if (n !== clues[c]) return false
  }
  // Walk the loop from the first edge; it must cover every line.
  let steps = 0
  let prevE = first
  let d = g.ends[first * 2 + 1]
  const start = g.ends[first * 2]
  while (d !== start) {
    let next = -1
    for (let i = 0; i < 4; i++) {
      const e = g.dotEdges[d * 4 + i]
      if (e >= 0 && e !== prevE && lines[e] === 1) next = e
    }
    if (next < 0) return false
    d = g.ends[next * 2] === d ? g.ends[next * 2 + 1] : g.ends[next * 2]
    prevE = next
    steps++
  }
  return steps + 1 === total
}

export function lineCount(g: Geometry, lines: ArrayLike<number>, cell: number): number {
  let n = 0
  for (let i = 0; i < 4; i++) if (lines[g.cellEdges[cell * 4 + i]] === 1) n++
  return n
}

// ---------- generator ----------

export interface LoopPuzzle {
  rows: number
  cols: number
  /** Per cell: 0..3, or -1 for no number. */
  clues: number[]
  /** '0'/'1' per edge. */
  solution: string
}

export interface FenceLevel {
  size: number
  technique: Technique
  /** Stop removing numbers at this share of cells. */
  minClueShare: number
  /** Inside region as a share of cells. */
  fill: [number, number]
}

export const LEVELS: Record<number, FenceLevel> = {
  1: { size: 5, technique: 'basic', minClueShare: 0.5, fill: [0.4, 0.55] },
  2: { size: 6, technique: 'basic', minClueShare: 0, fill: [0.4, 0.6] },
  3: { size: 7, technique: 'lookahead', minClueShare: 0.42, fill: [0.45, 0.6] },
  4: { size: 8, technique: 'lookahead', minClueShare: 0, fill: [0.45, 0.62] },
  5: { size: 10, technique: 'lookahead', minClueShare: 0, fill: [0.45, 0.62] },
}

/** A random hole-free region whose boundary is one simple loop. */
export function makeRegion(rows: number, cols: number, target: number, rng: Rng): Uint8Array {
  const n = rows * cols
  const inside = new Uint8Array(n)
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= rows || c >= cols ? 0 : inside[r * cols + c])
  // A dot with diagonal cells in and the other two out would meet the loop twice.
  const pinches = (r: number, c: number) => {
    for (const [dr, dc] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]) {
      const vr = r + dr
      const vc = c + dc
      const a = at(vr - 1, vc - 1)
      const b = at(vr - 1, vc)
      const cc = at(vr, vc - 1)
      const d = at(vr, vc)
      if (a === d && b === cc && a !== b) return true
    }
    return false
  }
  const outsideConnected = () => {
    const seen = new Uint8Array(n)
    const stack: number[] = []
    let outside = 0
    for (let i = 0; i < n; i++) {
      if (inside[i]) continue
      outside++
      const r = Math.floor(i / cols)
      const c = i % cols
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
        seen[i] = 1
        stack.push(i)
      }
    }
    let reached = stack.length
    while (stack.length) {
      const i = stack.pop()!
      const r = Math.floor(i / cols)
      const c = i % cols
      for (const [dr, dc] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const rr = r + dr
        const cc = c + dc
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue
        const j = rr * cols + cc
        if (!inside[j] && !seen[j]) {
          seen[j] = 1
          reached++
          stack.push(j)
        }
      }
    }
    return reached === outside
  }
  inside[rng.int(0, n - 1)] = 1
  let size = 1
  while (size < target) {
    const cand: number[] = []
    const weight: number[] = []
    for (let i = 0; i < n; i++) {
      if (inside[i]) continue
      const r = Math.floor(i / cols)
      const c = i % cols
      const k = at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)
      if (k === 0) continue
      cand.push(i)
      weight.push(k === 1 ? 4 : k === 2 ? 1 : 0.25)
    }
    let added = false
    while (cand.length) {
      const j = rng.weightedIndex(weight)
      const i = cand[j]
      cand.splice(j, 1)
      weight.splice(j, 1)
      inside[i] = 1
      if (!pinches(Math.floor(i / cols), i % cols) && outsideConnected()) {
        added = true
        break
      }
      inside[i] = 0
    }
    if (!added) break
    size++
  }
  return inside
}

export function regionToSolution(g: Geometry, inside: Uint8Array): string {
  const out: string[] = []
  for (let e = 0; e < g.edges; e++) {
    const a = g.edgeCells[e * 2]
    const b = g.edgeCells[e * 2 + 1]
    const ia = a >= 0 ? inside[a] : 0
    const ib = b >= 0 ? inside[b] : 0
    out.push(ia !== ib ? '1' : '0')
  }
  return out.join('')
}

export function cluesFor(g: Geometry, solution: string): number[] {
  const out: number[] = []
  for (let c = 0; c < g.rows * g.cols; c++) {
    let n = 0
    for (let i = 0; i < 4; i++) if (solution[g.cellEdges[c * 4 + i]] === '1') n++
    out.push(n)
  }
  return out
}

export function generateLoop(level: number, rng: Rng): LoopPuzzle {
  const cfg = LEVELS[level] ?? LEVELS[1]
  const { size } = cfg
  const g = geometry(size, size)
  for (;;) {
    const share = cfg.fill[0] + rng.next() * (cfg.fill[1] - cfg.fill[0])
    const inside = makeRegion(size, size, Math.round(share * size * size), rng)
    const solution = regionToSolution(g, inside)
    const clues = cluesFor(g, solution)
    if (!deduce(g, clues, cfg.technique).solved) continue
    const floor = Math.ceil(cfg.minClueShare * size * size)
    let count = clues.length
    for (const cell of rng.shuffle(clues.map((_, i) => i))) {
      if (count <= floor) break
      const keep = clues[cell]
      clues[cell] = -1
      if (deduce(g, clues, cfg.technique).solved) count--
      else clues[cell] = keep
    }
    return { rows: size, cols: size, clues, solution }
  }
}
