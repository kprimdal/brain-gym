import type { Rng } from '../../lib/rng'
import { countSolutions, gradePuzzle, gridToString } from './engine'

export interface SudokuPuzzle {
  /** 81 chars, '0' = empty. */
  givens: string
  solution: string
  level: number
  /** Hardest technique tier the puzzle needs (equals level unless generation fell back). */
  tier: number
  clues: number
}

/**
 * Per level: the technique tier the puzzle must need, and a floor on clue count
 * so the easy levels stay gentle (lower levels keep more givens).
 */
export const LEVEL_CONFIG: Record<number, { tier: number; minClues: number }> = {
  1: { tier: 1, minClues: 36 },
  2: { tier: 2, minClues: 30 },
  3: { tier: 3, minClues: 26 },
  4: { tier: 4, minClues: 0 },
  5: { tier: 5, minClues: 0 },
}

const MAX_ATTEMPTS = 400

/** A random complete grid. */
export function randomSolution(rng: Rng): number[] {
  const out = new Array<number>(81).fill(0)
  const seedGrid = new Array<number>(81).fill(0)
  // Seed the first row with a shuffled 1..9 to spread the search, then fill the rest.
  rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach((d, i) => (seedGrid[i] = d))
  countSolutions(seedGrid, 1, (digits) => rng.shuffle(digits), out)
  return out
}

/**
 * Digs a puzzle with 180-degree symmetry. A removal is kept only if the
 * logical solver (limited to `tier`) can still finish, which also proves the
 * solution is unique. The result is then graded; it is accepted when its
 * hardest step is exactly `tier`.
 */
function attempt(rng: Rng, tier: number, minClues: number): { grid: number[]; solution: number[]; tier: number } {
  const solution = randomSolution(rng)
  const grid = solution.slice()
  let clues = 81
  const cells = rng.shuffle(Array.from({ length: 41 }, (_, i) => i))
  for (const i of cells) {
    const j = 80 - i
    const removing = i === j ? 1 : 2
    if (clues - removing < minClues) continue
    const keepI = grid[i]
    const keepJ = grid[j]
    grid[i] = 0
    grid[j] = 0
    if (gradePuzzle(grid, tier).solved) {
      clues -= removing
    } else {
      grid[i] = keepI
      grid[j] = keepJ
    }
  }
  return { grid, solution, tier: gradePuzzle(grid, tier).tier }
}

export function generateSudoku(level: number, rng: Rng): SudokuPuzzle {
  const cfg = LEVEL_CONFIG[level] ?? LEVEL_CONFIG[1]
  let best: { grid: number[]; solution: number[]; tier: number } | null = null
  for (let n = 0; n < MAX_ATTEMPTS; n++) {
    const a = attempt(rng, cfg.tier, cfg.minClues)
    if (a.tier === cfg.tier) {
      best = a
      break
    }
    if (!best || a.tier > best.tier) best = a
  }
  const { grid, solution, tier } = best!
  return {
    givens: gridToString(grid),
    solution: gridToString(solution),
    level,
    tier,
    clues: grid.filter(Boolean).length,
  }
}
