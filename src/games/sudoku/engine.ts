/**
 * Sudoku engine: brute-force solution counter and a human-style logical solver
 * that grades a puzzle by the hardest technique it needs.
 *
 * Grid: 81 numbers, row-major, 0 = empty. Candidates are 9-bit masks
 * (bit 0 = digit 1 ... bit 8 = digit 9).
 *
 * Tiers (= levels):
 *   1  naked single, hidden single
 *   2  locked candidates (pointing, box-line reduction)
 *   3  naked/hidden pairs and triples
 *   4  X-wing, XY-wing, naked/hidden quads
 *   5  swordfish, XYZ-wing, simple colouring
 * Anything the tier-5 solver cannot finish would need guessing or chains; the
 * generator never produces such puzzles.
 */

export const ALL = 0x1ff

export const ROW_OF = new Uint8Array(81)
export const COL_OF = new Uint8Array(81)
export const BOX_OF = new Uint8Array(81)
/** 27 units: rows 0-8, columns 9-17, boxes 18-26. */
export const UNITS: number[][] = []
export const PEERS: number[][] = []
/** SEES[a * 81 + b] = 1 if a and b share a unit (a != b). */
export const SEES = new Uint8Array(81 * 81)
const POP = new Uint8Array(512)
const LOW_DIGIT = new Uint8Array(512)

for (let i = 0; i < 81; i++) {
  ROW_OF[i] = Math.floor(i / 9)
  COL_OF[i] = i % 9
  BOX_OF[i] = Math.floor(ROW_OF[i] / 3) * 3 + Math.floor(COL_OF[i] / 3)
}
for (let u = 0; u < 27; u++) UNITS.push([])
for (let i = 0; i < 81; i++) {
  UNITS[ROW_OF[i]].push(i)
  UNITS[9 + COL_OF[i]].push(i)
  UNITS[18 + BOX_OF[i]].push(i)
}
for (let i = 0; i < 81; i++) {
  const set = new Set<number>()
  for (const u of [ROW_OF[i], 9 + COL_OF[i], 18 + BOX_OF[i]]) for (const j of UNITS[u]) if (j !== i) set.add(j)
  PEERS.push([...set])
  for (const j of set) SEES[i * 81 + j] = 1
}
for (let m = 0; m < 512; m++) {
  let c = 0
  for (let b = 0; b < 9; b++) if (m & (1 << b)) c++
  POP[m] = c
  let d = 0
  while (d < 9 && !(m & (1 << d))) d++
  LOW_DIGIT[m] = d + 1
}

export function popcount(mask: number): number {
  return POP[mask & ALL]
}
export function maskToDigits(mask: number): number[] {
  const out: number[] = []
  for (let d = 1; d <= 9; d++) if (mask & (1 << (d - 1))) out.push(d)
  return out
}

export function parseGrid(text: string): number[] {
  return [...text].map((ch) => (ch >= '1' && ch <= '9' ? Number(ch) : 0))
}
export function gridToString(grid: ArrayLike<number>): string {
  return Array.from(grid, (v) => String(v || 0)).join('')
}

/* ------------------------------------------------------------------ */
/* Brute force                                                         */
/* ------------------------------------------------------------------ */

/**
 * Counts solutions up to `limit` (default 2: enough to prove uniqueness).
 * If `order` is given it is called to choose the digit order (for random fills),
 * and `out` receives the first solution found.
 */
export function countSolutions(
  grid: ArrayLike<number>,
  limit = 2,
  order?: (digits: number[]) => number[],
  out?: number[],
): number {
  const g = Uint8Array.from(grid)
  const rowM = new Uint16Array(9)
  const colM = new Uint16Array(9)
  const boxM = new Uint16Array(9)
  for (let i = 0; i < 81; i++) {
    const v = g[i]
    if (!v) continue
    const bit = 1 << (v - 1)
    if (rowM[ROW_OF[i]] & bit || colM[COL_OF[i]] & bit || boxM[BOX_OF[i]] & bit) return 0
    rowM[ROW_OF[i]] |= bit
    colM[COL_OF[i]] |= bit
    boxM[BOX_OF[i]] |= bit
  }
  const empties: number[] = []
  for (let i = 0; i < 81; i++) if (!g[i]) empties.push(i)
  let count = 0

  const search = (): boolean => {
    let best = -1
    let bestMask = 0
    let bestCount = 10
    for (const i of empties) {
      if (g[i]) continue
      const m = ALL & ~(rowM[ROW_OF[i]] | colM[COL_OF[i]] | boxM[BOX_OF[i]])
      const c = POP[m]
      if (c === 0) return false
      if (c < bestCount) {
        best = i
        bestMask = m
        bestCount = c
        if (c === 1) break
      }
    }
    if (best === -1) {
      count++
      if (out && count === 1) for (let i = 0; i < 81; i++) out[i] = g[i]
      return count >= limit
    }
    const r = ROW_OF[best]
    const c = COL_OF[best]
    const b = BOX_OF[best]
    let digits = maskToDigits(bestMask)
    if (order) digits = order(digits)
    for (const d of digits) {
      const bit = 1 << (d - 1)
      g[best] = d
      rowM[r] |= bit
      colM[c] |= bit
      boxM[b] |= bit
      if (search()) return true
      g[best] = 0
      rowM[r] &= ~bit
      colM[c] &= ~bit
      boxM[b] &= ~bit
    }
    return false
  }
  search()
  return count
}

/* ------------------------------------------------------------------ */
/* Logical solver / grader                                             */
/* ------------------------------------------------------------------ */

export type Technique =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'lockedCandidates'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing'
  | 'xyWing'
  | 'nakedQuad'
  | 'hiddenQuad'
  | 'swordfish'
  | 'xyzWing'
  | 'simpleColoring'

export const TECHNIQUE_TIER: Record<Technique, number> = {
  nakedSingle: 1,
  hiddenSingle: 1,
  lockedCandidates: 2,
  nakedPair: 3,
  hiddenPair: 3,
  nakedTriple: 3,
  hiddenTriple: 3,
  xWing: 4,
  xyWing: 4,
  nakedQuad: 4,
  hiddenQuad: 4,
  swordfish: 5,
  xyzWing: 5,
  simpleColoring: 5,
}

export interface GradeResult {
  solved: boolean
  /** Hardest tier used (0 if nothing was needed). Meaningful when solved. */
  tier: number
  /** Number of technique applications. */
  steps: number
  used: Partial<Record<Technique, number>>
  /** Final grid (complete when solved). */
  grid: number[]
}

class Solver {
  v = new Uint8Array(81)
  c = new Uint16Array(81)
  left = 0
  broken = false

  constructor(grid: ArrayLike<number>) {
    for (let i = 0; i < 81; i++) this.c[i] = ALL
    this.left = 81
    for (let i = 0; i < 81; i++) if (grid[i]) this.place(i, grid[i])
  }

  place(i: number, d: number): void {
    if (this.v[i]) return
    const bit = 1 << (d - 1)
    if (!(this.c[i] & bit)) {
      this.broken = true
      return
    }
    this.v[i] = d
    this.c[i] = 0
    this.left--
    for (const p of PEERS[i]) {
      if (this.c[p] & bit) {
        this.c[p] &= ~bit
        if (!this.v[p] && this.c[p] === 0) this.broken = true
      }
    }
  }

  /** Removes candidates; returns true if anything changed. */
  elim(i: number, mask: number): boolean {
    if (this.v[i] || !(this.c[i] & mask)) return false
    this.c[i] &= ~mask
    if (this.c[i] === 0) this.broken = true
    return true
  }

  nakedSingle(): boolean {
    let found = false
    for (let i = 0; i < 81; i++) {
      if (!this.v[i] && POP[this.c[i]] === 1) {
        this.place(i, LOW_DIGIT[this.c[i]])
        found = true
      }
    }
    return found
  }

  hiddenSingle(): boolean {
    for (const unit of UNITS) {
      let once = 0
      let twice = 0
      for (const i of unit) {
        twice |= once & this.c[i]
        once |= this.c[i]
      }
      const single = once & ~twice
      if (!single) continue
      for (const i of unit) {
        const m = this.c[i] & single
        if (m) {
          this.place(i, LOW_DIGIT[m])
          return true
        }
      }
    }
    return false
  }

  lockedCandidates(): boolean {
    let changed = false
    // Pointing: digit in a box confined to one row/column.
    for (let b = 0; b < 9; b++) {
      const box = UNITS[18 + b]
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d
        let rows = 0
        let cols = 0
        let n = 0
        for (const i of box) {
          if (this.c[i] & bit) {
            rows |= 1 << ROW_OF[i]
            cols |= 1 << COL_OF[i]
            n++
          }
        }
        if (n < 2) continue
        if (POP[rows] === 1) {
          for (const i of UNITS[LOW_DIGIT[rows] - 1]) if (BOX_OF[i] !== b && this.elim(i, bit)) changed = true
        }
        if (POP[cols] === 1) {
          for (const i of UNITS[9 + LOW_DIGIT[cols] - 1]) if (BOX_OF[i] !== b && this.elim(i, bit)) changed = true
        }
      }
    }
    if (changed) return true
    // Box-line reduction: digit in a row/column confined to one box.
    for (let u = 0; u < 18; u++) {
      for (let d = 0; d < 9; d++) {
        const bit = 1 << d
        let boxes = 0
        let n = 0
        for (const i of UNITS[u]) {
          if (this.c[i] & bit) {
            boxes |= 1 << BOX_OF[i]
            n++
          }
        }
        if (n < 2 || POP[boxes] !== 1) continue
        const b = LOW_DIGIT[boxes] - 1
        for (const i of UNITS[18 + b]) {
          const inLine = u < 9 ? ROW_OF[i] === u : COL_OF[i] === u - 9
          if (!inLine && this.elim(i, bit)) changed = true
        }
      }
    }
    return changed
  }

  nakedSubset(k: number): boolean {
    for (const unit of UNITS) {
      const cells = unit.filter((i) => !this.v[i] && POP[this.c[i]] >= 2 && POP[this.c[i]] <= k)
      if (cells.length < k) continue
      const empties = unit.filter((i) => !this.v[i]).length
      if (empties <= k) continue
      let found = false
      combos(cells.length, k, (idx) => {
        let union = 0
        for (const j of idx) union |= this.c[cells[j]]
        if (POP[union] !== k) return false
        const members = idx.map((j) => cells[j])
        let changed = false
        for (const i of unit) if (!members.includes(i) && this.elim(i, union)) changed = true
        if (changed) found = true
        return changed
      })
      if (found) return true
    }
    return false
  }

  hiddenSubset(k: number): boolean {
    for (const unit of UNITS) {
      // positions[d] = mask over unit indices where digit d is a candidate
      const pos: number[] = []
      const digits: number[] = []
      let empties = 0
      for (let p = 0; p < 9; p++) if (!this.v[unit[p]]) empties++
      if (empties <= k) continue
      for (let d = 0; d < 9; d++) {
        let m = 0
        for (let p = 0; p < 9; p++) if (this.c[unit[p]] & (1 << d)) m |= 1 << p
        const n = POP[m]
        if (n >= 2 && n <= k) {
          pos.push(m)
          digits.push(d)
        }
      }
      if (digits.length < k) continue
      let found = false
      combos(digits.length, k, (idx) => {
        let union = 0
        let dmask = 0
        for (const j of idx) {
          union |= pos[j]
          dmask |= 1 << digits[j]
        }
        if (POP[union] !== k) return false
        let changed = false
        for (let p = 0; p < 9; p++) if (union & (1 << p) && this.elim(unit[p], ALL & ~dmask)) changed = true
        if (changed) found = true
        return changed
      })
      if (found) return true
    }
    return false
  }

  fish(n: number): boolean {
    for (let d = 0; d < 9; d++) {
      const bit = 1 << d
      for (const byRow of [true, false]) {
        const lines: number[] = []
        const masks: number[] = []
        for (let l = 0; l < 9; l++) {
          let m = 0
          for (let k = 0; k < 9; k++) {
            const i = byRow ? l * 9 + k : k * 9 + l
            if (this.c[i] & bit) m |= 1 << k
          }
          const cnt = POP[m]
          if (cnt >= 2 && cnt <= n) {
            lines.push(l)
            masks.push(m)
          }
        }
        if (lines.length < n) continue
        let found = false
        combos(lines.length, n, (idx) => {
          let union = 0
          for (const j of idx) union |= masks[j]
          if (POP[union] !== n) return false
          const base = new Set(idx.map((j) => lines[j]))
          let changed = false
          for (let k = 0; k < 9; k++) {
            if (!(union & (1 << k))) continue
            for (let l = 0; l < 9; l++) {
              if (base.has(l)) continue
              const i = byRow ? l * 9 + k : k * 9 + l
              if (this.elim(i, bit)) changed = true
            }
          }
          if (changed) found = true
          return changed
        })
        if (found) return true
      }
    }
    return false
  }

  xyWing(): boolean {
    for (let p = 0; p < 81; p++) {
      const pm = this.c[p]
      if (this.v[p] || POP[pm] !== 2) continue
      const wings = PEERS[p].filter((i) => !this.v[i] && POP[this.c[i]] === 2 && POP[this.c[i] & pm] === 1)
      for (let a = 0; a < wings.length; a++) {
        for (let b = a + 1; b < wings.length; b++) {
          const x = wings[a]
          const y = wings[b]
          const xm = this.c[x]
          const ym = this.c[y]
          if ((xm & pm) === (ym & pm)) continue
          const z = xm & ym & ~pm
          if (POP[z] !== 1 || (xm | ym | pm) !== (pm | z)) continue
          let changed = false
          for (const i of PEERS[x]) if (i !== y && i !== p && SEES[i * 81 + y] && this.elim(i, z)) changed = true
          if (changed) return true
        }
      }
    }
    return false
  }

  xyzWing(): boolean {
    for (let p = 0; p < 81; p++) {
      const pm = this.c[p]
      if (this.v[p] || POP[pm] !== 3) continue
      const wings = PEERS[p].filter((i) => !this.v[i] && POP[this.c[i]] === 2 && (this.c[i] & ~pm) === 0)
      for (let a = 0; a < wings.length; a++) {
        for (let b = a + 1; b < wings.length; b++) {
          const x = wings[a]
          const y = wings[b]
          if ((this.c[x] | this.c[y]) !== pm) continue
          const z = this.c[x] & this.c[y]
          if (POP[z] !== 1) continue
          let changed = false
          for (const i of PEERS[p]) {
            if (i !== x && i !== y && SEES[i * 81 + x] && SEES[i * 81 + y] && this.elim(i, z)) changed = true
          }
          if (changed) return true
        }
      }
    }
    return false
  }

  simpleColoring(): boolean {
    for (let d = 0; d < 9; d++) {
      const bit = 1 << d
      const adj = new Map<number, number[]>()
      for (const unit of UNITS) {
        const cells = unit.filter((i) => this.c[i] & bit)
        if (cells.length !== 2) continue
        const [a, b] = cells
        if (!adj.has(a)) adj.set(a, [])
        if (!adj.has(b)) adj.set(b, [])
        adj.get(a)!.push(b)
        adj.get(b)!.push(a)
      }
      const color = new Map<number, number>()
      for (const start of adj.keys()) {
        if (color.has(start)) continue
        const comp: number[] = []
        color.set(start, 0)
        const queue = [start]
        while (queue.length) {
          const cur = queue.pop()!
          comp.push(cur)
          for (const nb of adj.get(cur)!) {
            if (!color.has(nb)) {
              color.set(nb, 1 - color.get(cur)!)
              queue.push(nb)
            }
          }
        }
        if (comp.length < 4) continue
        const groups: number[][] = [comp.filter((i) => color.get(i) === 0), comp.filter((i) => color.get(i) === 1)]
        // Colour wrap: two cells of one colour see each other -> that colour is false.
        for (const g of [0, 1]) {
          const cells = groups[g]
          let clash = false
          for (let a = 0; a < cells.length && !clash; a++)
            for (let b = a + 1; b < cells.length; b++)
              if (SEES[cells[a] * 81 + cells[b]]) {
                clash = true
                break
              }
          if (clash) {
            let changed = false
            for (const i of cells) if (this.elim(i, bit)) changed = true
            if (changed) return true
          }
        }
        // Colour trap: a cell outside the chain that sees both colours.
        const inComp = new Set(comp)
        let changed = false
        for (let i = 0; i < 81; i++) {
          if (inComp.has(i) || !(this.c[i] & bit)) continue
          const sees0 = groups[0].some((j) => SEES[i * 81 + j])
          const sees1 = sees0 && groups[1].some((j) => SEES[i * 81 + j])
          if (sees1 && this.elim(i, bit)) changed = true
        }
        if (changed) return true
      }
    }
    return false
  }
}

/** Calls fn for each k-combination of 0..n-1. fn returns true to stop early. */
function combos(n: number, k: number, fn: (idx: number[]) => boolean): void {
  const idx = Array.from({ length: k }, (_, i) => i)
  while (true) {
    if (fn(idx)) return
    let i = k - 1
    while (i >= 0 && idx[i] === n - k + i) i--
    if (i < 0) return
    idx[i]++
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1
  }
}

const STEPS: { tier: number; name: Technique; run: (s: Solver) => boolean }[] = [
  { tier: 1, name: 'nakedSingle', run: (s) => s.nakedSingle() },
  { tier: 1, name: 'hiddenSingle', run: (s) => s.hiddenSingle() },
  { tier: 2, name: 'lockedCandidates', run: (s) => s.lockedCandidates() },
  { tier: 3, name: 'nakedPair', run: (s) => s.nakedSubset(2) },
  { tier: 3, name: 'hiddenPair', run: (s) => s.hiddenSubset(2) },
  { tier: 3, name: 'nakedTriple', run: (s) => s.nakedSubset(3) },
  { tier: 3, name: 'hiddenTriple', run: (s) => s.hiddenSubset(3) },
  { tier: 4, name: 'xWing', run: (s) => s.fish(2) },
  { tier: 4, name: 'xyWing', run: (s) => s.xyWing() },
  { tier: 4, name: 'nakedQuad', run: (s) => s.nakedSubset(4) },
  { tier: 4, name: 'hiddenQuad', run: (s) => s.hiddenSubset(4) },
  { tier: 5, name: 'swordfish', run: (s) => s.fish(3) },
  { tier: 5, name: 'xyzWing', run: (s) => s.xyzWing() },
  { tier: 5, name: 'simpleColoring', run: (s) => s.simpleColoring() },
]

/**
 * Solves like a person: always uses the easiest technique that makes progress.
 * `maxTier` limits which techniques are allowed. A puzzle the solver finishes
 * has exactly one solution (every step is a sound deduction).
 */
export function gradePuzzle(grid: ArrayLike<number>, maxTier = 5): GradeResult {
  const s = new Solver(grid)
  const used: Partial<Record<Technique, number>> = {}
  let tier = 0
  let steps = 0
  outer: while (s.left > 0 && !s.broken) {
    for (const step of STEPS) {
      if (step.tier > maxTier) break
      if (step.run(s)) {
        if (s.broken) break outer
        used[step.name] = (used[step.name] ?? 0) + 1
        if (step.tier > tier) tier = step.tier
        steps++
        continue outer
      }
    }
    break
  }
  return { solved: s.left === 0 && !s.broken, tier, steps, used, grid: Array.from(s.v) }
}
