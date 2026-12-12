/**
 * Generic solver for "distinct digits with sums" puzzles: killer sudoku
 * (rows, columns, boxes and cages) and cross sums (runs). Also used by the
 * cross-sums game in ../kakuro.
 *
 * Cells hold candidate masks (bit 0 = digit 1 ... bit 8 = digit 9). A group is
 * a set of cells whose digits are all different; when `sum` > 0 they must also
 * add up to it.
 *
 * Propagation per group, repeated to a fixed point:
 *   - digits already placed leave the other cells of the group;
 *   - for sum groups, the open cells keep only digits that occur in some set of
 *     distinct digits that fits the remaining sum and the open candidates
 *     (precomputed table), and a digit every such set needs that only one cell
 *     can take is placed there (hidden single).
 * Search branches on the cell with the fewest candidates.
 */

export interface SumGroup {
  cells: number[]
  /** 0 = digits only have to differ. */
  sum: number
}

export const ALL9 = 0x1ff
export const POP = new Uint8Array(512)
export const DIGIT_OF = new Uint8Array(512) // mask with one bit -> digit, else 0
for (let m = 0; m < 512; m++) {
  let c = 0
  for (let b = 0; b < 9; b++) if (m & (1 << b)) c++
  POP[m] = c
}
for (let d = 1; d <= 9; d++) DIGIT_OF[1 << (d - 1)] = d

const S_SPAN = 46
const tIdx = (k: number, s: number, avail: number) => (k * S_SPAN + s) * 512 + avail
/** Union of all k-sets of distinct digits from `avail` summing to s. */
export const COMBO_UNION = new Uint16Array(10 * S_SPAN * 512)
/** Intersection of the same sets (digits every such set needs). Only meaningful when the union is non-zero. */
export const COMBO_INTER = new Uint16Array(10 * S_SPAN * 512)
;(() => {
  const seen = new Uint8Array(10 * S_SPAN * 512)
  for (let set = 1; set < 512; set++) {
    let sum = 0
    for (let b = 0; b < 9; b++) if (set & (1 << b)) sum += b + 1
    const k = POP[set]
    // Every superset of `set` is an `avail` it fits into.
    for (let sup = set; sup < 512; sup = (sup + 1) | set) {
      const i = tIdx(k, sum, sup)
      COMBO_UNION[i] |= set
      COMBO_INTER[i] = seen[i] ? COMBO_INTER[i] & set : set
      seen[i] = 1
    }
  }
})()

/** Digits 1..9 that can appear in k distinct cells summing to s, given candidate mask `avail`. */
export function comboUnion(k: number, s: number, avail: number): number {
  if (k < 0 || k > 9 || s < 0 || s > 45) return 0
  return COMBO_UNION[tIdx(k, s, avail & ALL9)]
}

export interface SumModel {
  cellCount: number
  groups: SumGroup[]
}

export interface SolveOptions {
  limit?: number
  /** Initial candidate masks (givens are single bits). Defaults to all 1..9. */
  init?: ArrayLike<number>
  /** Gives the order digits are tried in (randomised fills). */
  order?: (digits: number[]) => number[]
  /** Stop after this many search nodes; the result is then `aborted`. */
  maxNodes?: number
}

export interface SolveResult {
  count: number
  /** Up to `limit` solutions as digit arrays. */
  solutions: number[][]
  /** Search nodes visited (1 = solved by propagation alone). */
  nodes: number
  aborted: boolean
}

interface Index {
  cellGroups: number[][]
  dirty: Uint8Array
  queue: Int32Array
}
const INDEX = new WeakMap<SumModel, Index>()
function indexOf(model: SumModel): Index {
  let ix = INDEX.get(model)
  if (!ix) {
    const cellGroups: number[][] = Array.from({ length: model.cellCount }, () => [])
    model.groups.forEach((g, gi) => g.cells.forEach((c) => cellGroups[c].push(gi)))
    ix = { cellGroups, dirty: new Uint8Array(model.groups.length), queue: new Int32Array(model.groups.length) }
    INDEX.set(model, ix)
  }
  return ix
}

/** Applies all group rules until nothing changes. Returns false on a contradiction. */
export function propagate(model: SumModel, cand: Uint16Array): boolean {
  const groups = model.groups
  const { cellGroups, dirty, queue } = indexOf(model)
  const G = groups.length
  // Circular work queue of groups whose cells changed.
  let head = 0
  let size = G
  for (let g = 0; g < G; g++) {
    queue[g] = g
    dirty[g] = 1
  }
  const touch = (c: number) => {
    const list = cellGroups[c]
    for (let k = 0; k < list.length; k++) {
      const gi = list[k]
      if (!dirty[gi]) {
        dirty[gi] = 1
        queue[(head + size) % G] = gi
        size++
      }
    }
  }
  const fail = () => {
    dirty.fill(0)
    return false
  }
  while (size > 0) {
    const g = queue[head]
    head = (head + 1) % G
    size--
    dirty[g] = 0
    {
      const { cells, sum } = groups[g]
      let used = 0
      let placed = 0
      let open = 0
      let openMask = 0
      for (let x = 0; x < cells.length; x++) {
        const m = cand[cells[x]]
        if (m === 0) return fail()
        const d = DIGIT_OF[m]
        if (d) {
          if (used & m) return fail()
          used |= m
          placed += d
        } else {
          open++
          openMask |= m
        }
      }
      if (open === 0) {
        if (sum && placed !== sum) return fail()
        continue
      }
      let allowed = ALL9 & ~used
      let required = 0
      if (sum) {
        const r = sum - placed
        if (r <= 0 || r > 45) return fail()
        const i = tIdx(open, r, openMask & ~used)
        allowed = COMBO_UNION[i]
        if (!allowed) return fail()
        required = COMBO_INTER[i]
      }
      for (let x = 0; x < cells.length; x++) {
        const c = cells[x]
        const m = cand[c]
        if (DIGIT_OF[m]) continue
        const nm = m & allowed
        if (nm !== m) {
          if (!nm) return fail()
          cand[c] = nm
          touch(c)
        }
      }
      // Hidden singles among digits the group must contain.
      while (required) {
        const bit = required & -required
        required &= required - 1
        if (used & bit) continue
        let where = -1
        let n = 0
        for (let x = 0; x < cells.length; x++) {
          if (cand[cells[x]] & bit) {
            n++
            where = cells[x]
          }
        }
        if (n === 0) return fail()
        if (n === 1 && cand[where] !== bit) {
          cand[where] = bit
          touch(where)
        }
      }
    }
  }
  return true
}

export function solveSums(model: SumModel, opts: SolveOptions = {}): SolveResult {
  const limit = opts.limit ?? 2
  const maxNodes = opts.maxNodes ?? Infinity
  const n = model.cellCount
  const start = new Uint16Array(n)
  for (let i = 0; i < n; i++) start[i] = opts.init ? opts.init[i] & ALL9 : ALL9
  const out: SolveResult = { count: 0, solutions: [], nodes: 0, aborted: false }

  const search = (cand: Uint16Array): void => {
    if (out.count >= limit || out.aborted) return
    if (++out.nodes > maxNodes) {
      out.aborted = true
      return
    }
    if (!propagate(model, cand)) return
    let best = -1
    let bestPop = 10
    for (let i = 0; i < n; i++) {
      const p = POP[cand[i]]
      if (p > 1 && p < bestPop) {
        bestPop = p
        best = i
        if (p === 2) break
      }
    }
    if (best < 0) {
      out.count++
      out.solutions.push(Array.from(cand, (m) => DIGIT_OF[m]))
      return
    }
    let digits: number[] = []
    for (let d = 1; d <= 9; d++) if (cand[best] & (1 << (d - 1))) digits.push(d)
    if (opts.order) digits = opts.order(digits)
    for (const d of digits) {
      const next = cand.slice()
      next[best] = 1 << (d - 1)
      search(next)
      if (out.count >= limit || out.aborted) return
    }
  }
  search(start)
  return out
}

/** Candidates left after propagation alone (no search), or null on a contradiction. */
export function propagateOnly(model: SumModel, init?: ArrayLike<number>): Uint16Array | null {
  const cand = new Uint16Array(model.cellCount)
  for (let i = 0; i < model.cellCount; i++) cand[i] = init ? init[i] & ALL9 : ALL9
  return propagate(model, cand) ? cand : null
}
