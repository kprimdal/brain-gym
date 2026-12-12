import type { Rng } from '../../lib/rng'
import { UNITS } from '../sudoku/engine'
import { randomSolution } from '../sudoku/generator'
import { propagateOnly, solveSums, type SumGroup, type SumModel } from './sumsolver'

export interface Cage {
  cells: number[]
  sum: number
}

export interface KillerPuzzle {
  level: number
  /** 81 chars, '0' = empty. */
  givens: string
  solution: string
  cages: Cage[]
}

interface LevelConfig {
  /** Relative weights of cage sizes 1..6 (index = size). */
  sizes: number[]
  /** Digits shown at the start. */
  givens: number
  /** True: must be solvable by propagation alone (no trial and error). */
  noSearch: boolean
  /** Upper bound on search nodes for the levels that allow some. */
  maxNodes: number
  /** Most single-cell cages allowed (each one is a given in disguise). */
  maxSingles: number
}

/**
 * Bigger cages, fewer givens and less help from propagation as the level rises.
 * Levels 1 to 3 never need trial and error by the solver's rules; 4 and 5 may
 * need a short look-ahead, which a person does with cage combinations and the
 * 45 rule.
 */
export const KILLER_LEVELS: Record<number, LevelConfig> = {
  1: { sizes: [0, 0, 6, 4, 1, 0, 0], givens: 8, noSearch: true, maxNodes: 1, maxSingles: 6 },
  2: { sizes: [0, 0, 4, 5, 2, 0, 0], givens: 3, noSearch: true, maxNodes: 1, maxSingles: 5 },
  3: { sizes: [0, 0, 3, 4, 3, 1, 0], givens: 0, noSearch: true, maxNodes: 1, maxSingles: 4 },
  4: { sizes: [0, 0, 2, 4, 3, 2, 0], givens: 0, noSearch: false, maxNodes: 40, maxSingles: 3 },
  5: { sizes: [0, 0, 1, 3, 3, 3, 1], givens: 0, noSearch: false, maxNodes: 100, maxSingles: 3 },
}

const NEIGHBOURS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9)
  const c = i % 9
  const out: number[] = []
  if (r > 0) out.push(i - 9)
  if (r < 8) out.push(i + 9)
  if (c > 0) out.push(i - 1)
  if (c < 8) out.push(i + 1)
  return out
})

/** Random partition into connected cages with no repeated digit. */
function partition(solution: number[], rng: Rng, cfg: LevelConfig): number[][] {
  const cageOf = new Array<number>(81).fill(-1)
  const cages: number[][] = []
  for (const start of rng.shuffle(Array.from({ length: 81 }, (_, i) => i))) {
    if (cageOf[start] >= 0) continue
    const target = rng.weightedIndex(cfg.sizes)
    const cage = [start]
    const id = cages.length
    cageOf[start] = id
    let digits = 1 << solution[start]
    while (cage.length < target) {
      const options: number[] = []
      for (const c of cage) {
        for (const nb of NEIGHBOURS[c]) {
          if (cageOf[nb] < 0 && !(digits & (1 << solution[nb])) && !options.includes(nb)) options.push(nb)
        }
      }
      if (options.length === 0) break
      const next = rng.pick(options)
      cage.push(next)
      cageOf[next] = id
      digits |= 1 << solution[next]
    }
    cages.push(cage)
  }
  // Merge single cells into a neighbouring cage where the digit is free.
  const maxSize = cfg.sizes.length - 1
  for (let id = 0; id < cages.length; id++) {
    if (cages[id].length !== 1) continue
    const cell = cages[id][0]
    const options = NEIGHBOURS[cell]
      .map((nb) => cageOf[nb])
      .filter((o) => o !== id && cages[o].length > 0 && cages[o].length < maxSize && !cages[o].some((x) => solution[x] === solution[cell]))
    if (options.length === 0) continue
    const into = rng.pick(options)
    cages[into].push(cell)
    cageOf[cell] = into
    cages[id] = []
  }
  return cages.filter((c) => c.length > 0)
}

function isConnected(cells: number[]): boolean {
  if (cells.length <= 1) return true
  const set = new Set(cells)
  const seen = new Set([cells[0]])
  const stack = [cells[0]]
  while (stack.length) {
    const c = stack.pop()!
    for (const nb of NEIGHBOURS[c]) if (set.has(nb) && !seen.has(nb)) (seen.add(nb), stack.push(nb))
  }
  return seen.size === cells.length
}

/** Splits a cage so that `cell` ends up in a smaller one. Returns false if no clean split exists. */
function splitAt(cages: number[][], cell: number, rng: Rng): boolean {
  const id = cages.findIndex((c) => c.includes(cell))
  const cage = cages[id]
  if (cage.length < 2) return false
  // Grow a connected piece from `cell` of about half the cage; keep it if the rest stays connected.
  // Pieces of two or more cells come first; a single cell is the last resort (it acts as a given).
  for (let tries = 0; tries < 8; tries++) {
    const half = Math.floor(cage.length / 2)
    const want = tries < 6 && cage.length >= 4 ? Math.max(2, half - (tries % 2)) : tries < 6 ? Math.max(1, half) : 1
    const piece = [cell]
    while (piece.length < want) {
      const options = piece.flatMap((c) => NEIGHBOURS[c]).filter((nb) => cage.includes(nb) && !piece.includes(nb))
      if (options.length === 0) break
      piece.push(rng.pick(options))
    }
    const rest = cage.filter((c) => !piece.includes(c))
    if (rest.length && isConnected(rest)) {
      cages[id] = piece
      cages.push(rest)
      return true
    }
  }
  return false
}

const UNIT_OF_CELLS = (cells: number[]): number => UNITS.findIndex((u) => cells.every((c) => u.includes(c)))

/**
 * Sum groups for the solver: the 27 units (sum 45), the cages, and the "45 rule"
 * groups a person uses: in each unit, the cells not covered by cages lying wholly
 * inside it (innies) sum to 45 minus those cages, and the cells of cages that
 * stick out of a unit (outies) sum to the overhang, when they share a unit and so
 * must differ.
 */
export function killerModel(cages: Cage[]): SumModel {
  const groups: SumGroup[] = UNITS.map((cells) => ({ cells, sum: 45 }))
  for (const c of cages) groups.push({ cells: c.cells, sum: c.sum })
  const seen = new Set<string>(groups.map((g) => g.cells.slice().sort((a, b) => a - b).join()))
  const add = (cells: number[], sum: number) => {
    if (cells.length === 0 || cells.length >= 9 || sum <= 0) return
    const key = cells.slice().sort((a, b) => a - b).join()
    if (seen.has(key) || UNIT_OF_CELLS(cells) < 0) return
    seen.add(key)
    groups.push({ cells, sum })
  }
  for (const unit of UNITS) {
    const inUnit = new Set(unit)
    let insideSum = 0
    const covered = new Set<number>()
    let touchSum = 0
    const outside: number[] = []
    for (const c of cages) {
      const inside = c.cells.filter((x) => inUnit.has(x))
      if (inside.length === 0) continue
      touchSum += c.sum
      if (inside.length === c.cells.length) {
        insideSum += c.sum
        for (const x of c.cells) covered.add(x)
      } else {
        for (const x of c.cells) if (!inUnit.has(x)) outside.push(x)
      }
    }
    add(
      unit.filter((x) => !covered.has(x)),
      45 - insideSum,
    )
    add(outside, touchSum - 45)
  }
  return { cellCount: 81, groups }
}

export function givensMask(givens: string): number[] {
  return [...givens].map((ch) => (ch === '0' ? 0x1ff : 1 << (Number(ch) - 1)))
}

/** Unique solution check (and how much search it took). */
export function analyseKiller(cages: Cage[], givens: string, maxNodes = 20000) {
  return solveSums(killerModel(cages), { limit: 2, init: givensMask(givens), maxNodes })
}

function attempt(level: number, rng: Rng): KillerPuzzle | null {
  const cfg = KILLER_LEVELS[level]
  const solution = randomSolution(rng)
  const cells = partition(solution, rng, cfg)
  const givens = new Array<number>(81).fill(0)
  for (const i of rng.shuffle(Array.from({ length: 81 }, (_, i) => i)).slice(0, cfg.givens)) givens[i] = solution[i]

  for (let round = 0; round < 40; round++) {
    if (cells.filter((c) => c.length === 1).length > cfg.maxSingles) return null
    const cages = cells.map((c) => ({ cells: c, sum: c.reduce((s, x) => s + solution[x], 0) }))
    const givenStr = givens.join('')
    const model = killerModel(cages)
    const init = givensMask(givenStr)
    // Cells propagation alone cannot settle, and cells where another solution differs.
    let trouble: number[] = []
    const prop = propagateOnly(model, init)
    if (!prop) return null
    const open = Array.from({ length: 81 }, (_, i) => i).filter((i) => prop[i] & (prop[i] - 1))
    if (open.length === 0) {
      return { level, givens: givenStr, solution: solution.join(''), cages }
    }
    if (cfg.noSearch) {
      trouble = open
    } else {
      const res = solveSums(model, { limit: 2, init, maxNodes: cfg.maxNodes + 1 })
      if (!res.aborted && res.count === 1 && res.nodes <= cfg.maxNodes) {
        return { level, givens: givenStr, solution: solution.join(''), cages }
      }
      if (res.count >= 2) trouble = res.solutions[0].map((d, i) => (d !== res.solutions[1][i] ? i : -1)).filter((i) => i >= 0)
      else trouble = open
    }
    // Tighten: split a cage through a troublesome cell (never add givens on the harder levels).
    const target = rng.pick(trouble)
    if (!splitAt(cells, target, rng)) {
      if (level >= 3) return null
      givens[target] = solution[target]
    }
  }
  return null
}

/** A killer puzzle with exactly one solution, checked by the solver. */
export function generateKiller(level: number, rng: Rng): KillerPuzzle {
  const lv = Math.min(5, Math.max(1, Math.round(level)))
  for (let i = 0; i < 200; i++) {
    const p = attempt(lv, rng)
    if (p) return p
  }
  throw new Error('killer: generation failed')
}
