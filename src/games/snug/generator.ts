import type { Rng } from '../../lib/rng'

/**
 * Shape fitting: cut a square board into polyomino pieces (3 to 5 cells), then
 * hand the pieces over turned (and at higher levels flipped). The board is
 * built from a known tiling, so every puzzle can be filled.
 */

export type XY = [number, number]

export interface SnugPiece {
  /** Cells in the orientation used by the known tiling, normalised to start at 0,0. */
  cells: XY[]
}

export interface SnugPuzzle {
  size: number
  pieces: SnugPiece[]
  /** Top-left cell of each piece in the known tiling (orientation 0). */
  solution: XY[]
  /** Orientation each piece starts in, 0..7. */
  start: number[]
}

export interface SnugLevel {
  size: number
  pieces: number
  /** 'none': pieces start as they fit; 'turn': turned; 'flip': turned and flipped. */
  shuffle: 'none' | 'turn' | 'flip'
}

export const LEVELS: Record<number, SnugLevel> = {
  1: { size: 4, pieces: 4, shuffle: 'none' },
  2: { size: 5, pieces: 6, shuffle: 'turn' },
  3: { size: 6, pieces: 8, shuffle: 'flip' },
  4: { size: 7, pieces: 11, shuffle: 'flip' },
  5: { size: 8, pieces: 14, shuffle: 'flip' },
}

export const MIN_PIECE = 3
export const MAX_PIECE = 5

// ---------- orientation ----------

export function normalise(cells: readonly XY[]): XY[] {
  let mx = Infinity
  let my = Infinity
  for (const [x, y] of cells) {
    if (x < mx) mx = x
    if (y < my) my = y
  }
  return cells.map(([x, y]) => [x - mx, y - my])
}

/**
 * Orientation o in 0..7: mirror left-right first when o >= 4, then turn
 * clockwise (o % 4) times. Cell order is kept, so a cell can be followed.
 */
export function orient(cells: readonly XY[], o: number): XY[] {
  let out: XY[] = cells.map(([x, y]) => (o >= 4 ? [-x, y] : [x, y]))
  for (let k = 0; k < o % 4; k++) out = out.map(([x, y]) => [-y, x])
  return normalise(out)
}

/** Orientation after turning the current figure a quarter clockwise. */
export const turned = (o: number) => ((o % 4) + 1) % 4 + (o >= 4 ? 4 : 0)

/** Orientation after flipping the current figure left-right. */
export const flipped = (o: number) => (o < 4 ? 4 + ((4 - o) % 4) : (4 - (o % 4)) % 4)

export function extent(cells: readonly XY[]): { w: number; h: number } {
  let w = 0
  let h = 0
  for (const [x, y] of cells) {
    w = Math.max(w, x + 1)
    h = Math.max(h, y + 1)
  }
  return { w, h }
}

/** Key of the free shape (same under any turn or flip). */
export function shapeKey(cells: readonly XY[]): string {
  let best = ''
  for (let o = 0; o < 8; o++) {
    const k = orient(cells, o)
      .map(([x, y]) => `${x},${y}`)
      .sort()
      .join(' ')
    if (!best || k < best) best = k
  }
  return best
}

const isStraight = (cells: readonly XY[]) => {
  const { w, h } = extent(normalise(cells))
  return w === 1 || h === 1
}

// ---------- tiling ----------

const N4: XY[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

/** Sizes of the empty regions of a board (-1 = empty). */
function emptyRegions(grid: Int8Array, size: number): number[] {
  const seen = new Uint8Array(grid.length)
  const out: number[] = []
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== -1 || seen[i]) continue
    let n = 0
    const stack = [i]
    seen[i] = 1
    while (stack.length) {
      const j = stack.pop()!
      n++
      const x = j % size
      const y = Math.floor(j / size)
      for (const [dx, dy] of N4) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
        const k = ny * size + nx
        if (grid[k] === -1 && !seen[k]) {
          seen[k] = 1
          stack.push(k)
        }
      }
    }
    out.push(n)
  }
  return out
}

/**
 * Grows piece `id` from `start` to `target` cells, marking the grid. Cells
 * that hug walls and filled cells are favoured, which leaves fewer slivers.
 * Undoes its marks and returns null when it runs out of room.
 */
function growPiece(grid: Int8Array, size: number, start: number, target: number, id: number, rng: Rng): XY[] | null {
  const cells: XY[] = [[start % size, Math.floor(start / size)]]
  grid[start] = id
  const filled = (x: number, y: number) => x < 0 || y < 0 || x >= size || y >= size || grid[y * size + x] !== -1
  while (cells.length < target) {
    const options: XY[] = []
    const weights: number[] = []
    for (const [x, y] of cells)
      for (const [dx, dy] of N4) {
        const nx = x + dx
        const ny = y + dy
        if (filled(nx, ny)) continue
        let walls = 0
        for (const [ex, ey] of N4) {
          const wx = nx + ex
          const wy = ny + ey
          if (filled(wx, wy) && (wx < 0 || wy < 0 || wx >= size || wy >= size || grid[wy * size + wx] !== id)) walls++
        }
        options.push([nx, ny])
        weights.push(1 + walls * walls)
      }
    if (!options.length) {
      for (const [x, y] of cells) grid[y * size + x] = -1
      return null
    }
    const [nx, ny] = options[rng.weightedIndex(weights)]
    grid[ny * size + nx] = id
    cells.push([nx, ny])
  }
  return cells
}

/** One attempt at cutting the board into `count` pieces. Null when it paints itself into a corner. */
function tryTiling(size: number, count: number, rng: Rng): XY[][] | null {
  const grid = new Int8Array(size * size).fill(-1)
  const pieces: XY[][] = []
  let left = size * size
  for (let p = 0; p < count; p++) {
    const remaining = count - p - 1
    const sizes: number[] = []
    for (let t = MIN_PIECE; t <= MAX_PIECE; t++) {
      const after = left - t
      if (after >= remaining * MIN_PIECE && after <= remaining * MAX_PIECE) sizes.push(t)
    }
    if (!sizes.length) return null
    // Favour bigger pieces a little: they make for a more interesting fit.
    const target = sizes[rng.weightedIndex(sizes.map((t) => t - 1.5))]
    // Start from the first empty cell in reading order so no gaps are left behind.
    const start = grid.indexOf(-1)
    let cells: XY[] | null = null
    for (let attempt = 0; attempt < 12 && !cells; attempt++) {
      cells = growPiece(grid, size, start, target, p, rng)
      if (cells && emptyRegions(grid, size).some((n) => n < MIN_PIECE)) {
        for (const [x, y] of cells) grid[y * size + x] = -1
        cells = null
      }
    }
    if (!cells) return null
    left -= target
    pieces.push(cells)
  }
  return left === 0 ? pieces : null
}

function acceptable(pieces: XY[][]): boolean {
  const counts = new Map<string, number>()
  let straights = 0
  for (const cells of pieces) {
    const k = shapeKey(cells)
    counts.set(k, (counts.get(k) ?? 0) + 1)
    if (isStraight(cells)) straights++
  }
  if (straights > 1) return false
  for (const n of counts.values()) if (n > 2) return false
  return true
}

export function generateSnug(level: number, rng: Rng): SnugPuzzle {
  const cfg = LEVELS[level] ?? LEVELS[1]
  for (;;) {
    const tiling = tryTiling(cfg.size, cfg.pieces, rng)
    if (!tiling || !acceptable(tiling)) continue
    const order = rng.shuffle(tiling.map((_, i) => i))
    const pieces: SnugPiece[] = []
    const solution: XY[] = []
    const start: number[] = []
    for (const i of order) {
      const cells = tiling[i]
      let mx = Infinity
      let my = Infinity
      for (const [x, y] of cells) {
        mx = Math.min(mx, x)
        my = Math.min(my, y)
      }
      const norm = normalise(cells)
      pieces.push({ cells: norm })
      solution.push([mx, my])
      start.push(cfg.shuffle === 'none' ? 0 : cfg.shuffle === 'turn' ? rng.int(0, 3) : rng.int(0, 7))
    }
    return { size: cfg.size, pieces, solution, start }
  }
}
