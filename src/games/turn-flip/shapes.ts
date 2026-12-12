import type { Rng } from '../../lib/rng'

/**
 * Mental rotation trials. A trial shows one figure on the left and, on the
 * right, either the same figure turned, or its mirror image turned. Levels 1-3
 * use flat polyominoes; 4-5 use 3D cube chains drawn in isometric view.
 *
 * Every figure is chiral (its mirror image is not a rotation of it) and has no
 * rotational symmetry, so "same" and "mirror" can always be told apart and a
 * "same" figure never looks identical to the left one.
 */

export type Level = 1 | 2 | 3 | 4 | 5

export const DRILL_MS = 90_000

/** Net correct answers (right minus wrong) for a full score in 90 s. */
export const TARGET: Record<number, number> = { 1: 26, 2: 21, 3: 17, 4: 13, 5: 10 }

export interface LevelConfig {
  dim: 2 | 3
  cells: number
  /** 2D only: allowed turn steps in degrees for the right figure. */
  angleStep?: number
  /** 2D only: left figure also starts at a random angle. */
  tiltLeft?: boolean
  /** 3D only: right figure turns only around the vertical axis. */
  verticalOnly?: boolean
}

export const CONFIG: Record<number, LevelConfig> = {
  1: { dim: 2, cells: 5, angleStep: 90 },
  2: { dim: 2, cells: 6, angleStep: 45 },
  3: { dim: 2, cells: 8, angleStep: 15, tiltLeft: true },
  4: { dim: 3, cells: 8, verticalOnly: true },
  5: { dim: 3, cells: 10 },
}

export type Cell2 = [number, number]
export type Cube = [number, number, number]

export interface Trial2D {
  dim: 2
  cells: Cell2[]
  leftAngle: number
  rightAngle: number
  mirrored: boolean
}

export interface Trial3D {
  dim: 3
  left: Cube[]
  right: Cube[]
  mirrored: boolean
}

export type Trial = Trial2D | Trial3D

// ---------- 2D ----------

const N4: Cell2[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

export function key2(cells: readonly Cell2[]): string {
  let mx = Infinity
  let my = Infinity
  for (const [x, y] of cells) {
    if (x < mx) mx = x
    if (y < my) my = y
  }
  return cells
    .map(([x, y]) => `${x - mx},${y - my}`)
    .sort()
    .join(' ')
}

export const rot2 = (cells: readonly Cell2[]): Cell2[] => cells.map(([x, y]) => [-y, x])
export const mirror2 = (cells: readonly Cell2[]): Cell2[] => cells.map(([x, y]) => [-x, y])

/** The keys of the four rotations of a 2D figure. */
export function rotations2(cells: readonly Cell2[]): string[] {
  const out: string[] = []
  let c = cells.slice() as Cell2[]
  for (let i = 0; i < 4; i++) {
    out.push(key2(c))
    c = rot2(c)
  }
  return out
}

/** True when all 8 rotations and reflections differ: chiral with no symmetry. */
export function isAsymmetric2(cells: readonly Cell2[]): boolean {
  const all = new Set([...rotations2(cells), ...rotations2(mirror2(cells))])
  return all.size === 8
}

function growPolyomino(n: number, rng: Rng): Cell2[] {
  const cells: Cell2[] = [[0, 0]]
  const has = new Set(['0,0'])
  while (cells.length < n) {
    const [x, y] = rng.pick(cells)
    const [dx, dy] = rng.pick(N4)
    const k = `${x + dx},${y + dy}`
    if (has.has(k)) continue
    has.add(k)
    cells.push([x + dx, y + dy])
  }
  return cells
}

function extent2(cells: readonly Cell2[]): number {
  const xs = cells.map((c) => c[0])
  const ys = cells.map((c) => c[1])
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1
}

export function makeShape2(n: number, rng: Rng): Cell2[] {
  for (;;) {
    const cells = growPolyomino(n, rng)
    if (extent2(cells) >= Math.min(4, n - 1) && isAsymmetric2(cells)) return cells
  }
}

function trial2(cfg: LevelConfig, mirrored: boolean, rng: Rng): Trial2D {
  const cells = makeShape2(cfg.cells, rng)
  const step = cfg.angleStep ?? 90
  const steps = 360 / step
  const leftAngle = cfg.tiltLeft ? rng.int(0, steps - 1) * step : 0
  // Never an unturned "same": that would be trivially identical.
  const turn = rng.int(1, steps - 1) * step
  return { dim: 2, cells, leftAngle, rightAngle: (leftAngle + turn) % 360, mirrored }
}

// ---------- 3D ----------

type Mat = readonly [number, number, number, number, number, number, number, number, number]

const ID: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const RX: Mat = [1, 0, 0, 0, 0, -1, 0, 1, 0]
const RY: Mat = [0, 0, 1, 0, 1, 0, -1, 0, 0]
export const RZ: Mat = [0, -1, 0, 1, 0, 0, 0, 0, 1]

function mul(a: Mat, b: Mat): Mat {
  const r: number[] = []
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j])
  return r as unknown as Mat
}

/** The 24 proper rotations of the cube, identity first. */
export const ROTATIONS: readonly Mat[] = (() => {
  const seen = new Map<string, Mat>([[ID.join(), ID]])
  const queue: Mat[] = [ID]
  while (queue.length) {
    const m = queue.shift()!
    for (const g of [RX, RY, RZ]) {
      const n = mul(g, m)
      const k = n.join()
      if (!seen.has(k)) {
        seen.set(k, n)
        queue.push(n)
      }
    }
  }
  return [...seen.values()]
})()

export function apply3(m: Mat, cubes: readonly Cube[]): Cube[] {
  return cubes.map(([x, y, z]) => [
    m[0] * x + m[1] * y + m[2] * z,
    m[3] * x + m[4] * y + m[5] * z,
    m[6] * x + m[7] * y + m[8] * z,
  ])
}

export const mirror3 = (cubes: readonly Cube[]): Cube[] => cubes.map(([x, y, z]) => [-x, y, z])

export function key3(cubes: readonly Cube[]): string {
  let mx = Infinity
  let my = Infinity
  let mz = Infinity
  for (const [x, y, z] of cubes) {
    mx = Math.min(mx, x)
    my = Math.min(my, y)
    mz = Math.min(mz, z)
  }
  return cubes
    .map(([x, y, z]) => `${x - mx},${y - my},${z - mz}`)
    .sort()
    .join(' ')
}

/** All 24 rotations distinct and none equal to the mirror image. */
export function isAsymmetric3(cubes: readonly Cube[]): boolean {
  const rots = new Set(ROTATIONS.map((m) => key3(apply3(m, cubes))))
  if (rots.size !== 24) return false
  const mir = mirror3(cubes)
  return ROTATIONS.every((m) => !rots.has(key3(apply3(m, mir))))
}

/**
 * Isometric view from (+1, +1, +1): two cubes on the same line of sight
 * would hide one another. A figure is readable when no two share one, and no
 * cube is boxed in on all three visible sides.
 */
export function isReadable(cubes: readonly Cube[]): boolean {
  const sight = new Set<string>()
  const has = new Set(cubes.map((c) => c.join()))
  for (const [x, y, z] of cubes) {
    const k = `${x - z},${y - z}`
    if (sight.has(k)) return false
    sight.add(k)
    if (has.has(`${x + 1},${y},${z}`) && has.has(`${x},${y + 1},${z}`) && has.has(`${x},${y},${z + 1}`)) return false
  }
  return true
}

const DIRS: Cube[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]

/** A chain of cubes in four straight arms, each at right angles to the last. */
export function makeChain(n: number, rng: Rng): Cube[] {
  for (;;) {
    // Split n - 1 cubes into four arms of 1..3.
    const arms = [1, 1, 1, 1]
    let left = n - 1 - 4
    while (left > 0) {
      const i = rng.int(0, 3)
      if (arms[i] < 3) {
        arms[i]++
        left--
      }
    }
    const cubes: Cube[] = [[0, 0, 0]]
    const has = new Set(['0,0,0'])
    let prev: Cube | null = null
    let ok = true
    for (const len of arms) {
      const options = DIRS.filter((d) => !prev || d[0] * prev[0] + d[1] * prev[1] + d[2] * prev[2] === 0)
      const d = rng.pick(options)
      for (let s = 0; s < len && ok; s++) {
        const [x, y, z] = cubes[cubes.length - 1]
        const next: Cube = [x + d[0], y + d[1], z + d[2]]
        if (has.has(next.join())) ok = false
        // Keep the chain readable: no touching faces except with the previous cube.
        for (const e of DIRS) {
          const nb = `${next[0] + e[0]},${next[1] + e[1]},${next[2] + e[2]}`
          if (nb !== [x, y, z].join() && has.has(nb)) ok = false
        }
        cubes.push(next)
        has.add(next.join())
      }
      prev = d
      if (!ok) break
    }
    if (!ok) continue
    const used = [0, 1, 2].filter((a) => new Set(cubes.map((c) => c[a])).size > 1)
    if (used.length === 3 && isAsymmetric3(cubes)) return cubes
  }
}

function trial3(cfg: LevelConfig, mirrored: boolean, rng: Rng): Trial3D {
  for (;;) {
    const shape = makeChain(cfg.cells, rng)
    const base = rng.pick(ROTATIONS)
    const left = apply3(base, shape)
    if (!isReadable(left)) continue
    const source = apply3(base, mirrored ? mirror3(shape) : shape)
    const leftKey = key3(left)
    for (let tries = 0; tries < 12; tries++) {
      let turn: Mat
      if (cfg.verticalOnly) {
        const k = rng.int(1, 3)
        turn = k === 1 ? RZ : k === 2 ? mul(RZ, RZ) : mul(RZ, mul(RZ, RZ))
      } else {
        turn = ROTATIONS[rng.int(1, 23)]
      }
      const right = apply3(turn, source)
      if (isReadable(right) && key3(right) !== leftKey) return { dim: 3, left, right, mirrored }
    }
  }
}

// ---------- sequence ----------

/**
 * `count` trials, half mirrored, shuffled in blocks of ten so runs of the same
 * answer stay short.
 */
export function makeTrials(level: number, rng: Rng, count = 80): Trial[] {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const out: Trial[] = []
  while (out.length < count) {
    const block = rng.shuffle([true, true, true, true, true, false, false, false, false, false])
    for (const mirrored of block) {
      out.push(cfg.dim === 2 ? trial2(cfg, mirrored, rng) : trial3(cfg, mirrored, rng))
    }
  }
  return out.slice(0, count)
}

export function turnFlipScore(level: number, correct: number, wrong: number): number {
  const target = TARGET[level] ?? TARGET[1]
  return Math.max(0, Math.min(1, (correct - wrong) / target))
}

// ---------- drawing ----------

export interface Face {
  points: string
  shade: 'top' | 'right' | 'left'
}

const C30 = Math.sqrt(3) / 2

function project(x: number, y: number, z: number): [number, number] {
  return [(x - y) * C30, (x + y) * 0.5 - z]
}

/** Visible faces of a cube figure, back to front, plus their bounds. */
export function isoFaces(cubes: readonly Cube[]): { faces: Face[]; minX: number; minY: number; maxX: number; maxY: number } {
  const has = new Set(cubes.map((c) => c.join()))
  const order = cubes.slice().sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
  const faces: Face[] = []
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const poly = (pts: Cube[], shade: Face['shade']) => {
    const p = pts.map(([x, y, z]) => project(x, y, z))
    for (const [u, v] of p) {
      minX = Math.min(minX, u)
      maxX = Math.max(maxX, u)
      minY = Math.min(minY, v)
      maxY = Math.max(maxY, v)
    }
    faces.push({ shade, points: p.map(([u, v]) => `${u.toFixed(3)},${v.toFixed(3)}`).join(' ') })
  }
  for (const [x, y, z] of order) {
    if (!has.has(`${x},${y},${z + 1}`))
      poly(
        [
          [x, y, z + 1],
          [x + 1, y, z + 1],
          [x + 1, y + 1, z + 1],
          [x, y + 1, z + 1],
        ],
        'top',
      )
    if (!has.has(`${x + 1},${y},${z}`))
      poly(
        [
          [x + 1, y, z],
          [x + 1, y + 1, z],
          [x + 1, y + 1, z + 1],
          [x + 1, y, z + 1],
        ],
        'right',
      )
    if (!has.has(`${x},${y + 1},${z}`))
      poly(
        [
          [x, y + 1, z],
          [x + 1, y + 1, z],
          [x + 1, y + 1, z + 1],
          [x, y + 1, z + 1],
        ],
        'left',
      )
  }
  return { faces, minX, minY, maxX, maxY }
}

/** Centre of a 2D figure and the radius that contains it at any angle. */
export function frame2(cells: readonly Cell2[]): { cx: number; cy: number; r: number } {
  let cx = 0
  let cy = 0
  for (const [x, y] of cells) {
    cx += x + 0.5
    cy += y + 0.5
  }
  cx /= cells.length
  cy /= cells.length
  let r = 0
  for (const [x, y] of cells)
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      r = Math.max(r, Math.hypot(x + dx - cx, y + dy - cy))
  return { cx, cy, r }
}
