/**
 * Exact solver for "build the target from these numbers with + − × ÷".
 * Rules: each number used at most once, every intermediate result a whole
 * number greater than zero. − and ÷ always take the larger operand first.
 */

export type Op = '+' | '−' | '×' | '÷'
export const OPS: readonly Op[] = ['+', '−', '×', '÷']

export interface Step {
  a: number
  op: Op
  b: number
  result: number
}

/**
 * Combine two values under the game's rules. Returns null when the result
 * would not be a whole positive number. − and ÷ are order-free: the larger
 * value comes first, as on the board.
 */
export function combine(x: number, y: number, op: Op): number | null {
  const hi = Math.max(x, y)
  const lo = Math.min(x, y)
  switch (op) {
    case '+':
      return x + y
    case '×':
      return x * y
    case '−':
      return hi - lo > 0 ? hi - lo : null
    case '÷':
      return lo > 0 && hi % lo === 0 ? hi / lo : null
  }
}

/** Intermediate values above this are ignored by the generator's search (players are not limited). */
export const SEARCH_CAP = 4000

/**
 * For every value reachable from `numbers`, the fewest operations needed.
 * Values that are in `numbers` themselves map to 0. Subset DP: each subset of
 * the numbers gets the set of values that use exactly that subset.
 */
export function reachable(numbers: readonly number[], cap = SEARCH_CAP): Map<number, number> {
  const n = numbers.length
  const full = (1 << n) - 1
  const sets: Set<number>[] = new Array(full + 1)
  const pop = (m: number) => {
    let c = 0
    for (; m; m &= m - 1) c++
    return c
  }
  const order = Array.from({ length: full }, (_, i) => i + 1).sort((p, q) => pop(p) - pop(q))
  for (const mask of order) {
    if (pop(mask) === 1) {
      sets[mask] = new Set([numbers[31 - Math.clz32(mask)]])
      continue
    }
    const out = new Set<number>()
    const low = mask & -mask
    // Each split once: the part holding the lowest bit is A.
    for (let a = (mask - 1) & mask; a > 0; a = (a - 1) & mask) {
      if (!(a & low)) continue
      const b = mask ^ a
      if (b === 0) continue
      for (const x of sets[a]) {
        for (const y of sets[b]) {
          const s = x + y
          if (s <= cap) out.add(s)
          const p = x * y
          if (p <= cap) out.add(p)
          if (x !== y) out.add(x > y ? x - y : y - x)
          if (x >= y ? x % y === 0 : y % x === 0) out.add(x >= y ? x / y : y / x)
        }
      }
    }
    sets[mask] = out
  }
  const best = new Map<number, number>()
  for (const mask of order) {
    const ops = pop(mask) - 1
    for (const v of sets[mask]) {
      const prev = best.get(v)
      if (prev === undefined || ops < prev) best.set(v, ops)
    }
  }
  return best
}

/**
 * A shortest list of steps that reaches `target`, or null. Iterative
 * deepening over pairs, so the first solution found uses the fewest steps.
 */
export function solve(numbers: readonly number[], target: number, cap = SEARCH_CAP): Step[] | null {
  if (numbers.includes(target)) return []
  const path: Step[] = []
  const dfs = (pool: number[], depth: number): boolean => {
    if (depth === 0) return false
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const x = pool[i]
        const y = pool[j]
        const rest = pool.filter((_, k) => k !== i && k !== j)
        for (const op of OPS) {
          const r = combine(x, y, op)
          if (r === null || r > cap) continue
          // Skip steps that change nothing (× 1, ÷ 1): they never shorten a solution.
          if ((op === '×' || op === '÷') && (x === 1 || y === 1)) continue
          path.push({ a: Math.max(x, y), op, b: Math.min(x, y), result: r })
          if (r === target) return true
          if (dfs([...rest, r], depth - 1)) return true
          path.pop()
        }
      }
    }
    return false
  }
  for (let d = 1; d < numbers.length; d++) {
    path.length = 0
    if (dfs(numbers.slice(), d)) return path.slice()
  }
  return null
}

/** Applies steps to the numbers and checks every rule. Returns the final value or null if any step is illegal. */
export function checkSteps(numbers: readonly number[], steps: readonly Step[]): number | null {
  const pool = numbers.slice()
  let last: number | null = null
  for (const s of steps) {
    const ia = pool.indexOf(s.a)
    if (ia < 0) return null
    pool.splice(ia, 1)
    const ib = pool.indexOf(s.b)
    if (ib < 0) return null
    pool.splice(ib, 1)
    const r = combine(s.a, s.b, s.op)
    if (r === null || r !== s.result || r <= 0 || !Number.isInteger(r)) return null
    pool.push(r)
    last = r
  }
  return last
}
