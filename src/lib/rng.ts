/**
 * Seeded pseudo-random numbers. Every puzzle generator takes an `Rng` so the
 * same seed always produces the same puzzle (reproducible and testable).
 *
 * Core: mulberry32, a tiny 32-bit PRNG with good statistical quality for games.
 */

export interface Rng {
  /** Float in [0, 1). */
  next(): number
  /** Integer in [min, max], both inclusive. */
  int(min: number, max: number): number
  /** True with probability p. */
  chance(p: number): boolean
  /** One element of a non-empty array. */
  pick<T>(items: readonly T[]): T
  /** A shuffled copy (Fisher-Yates). The input is not modified. */
  shuffle<T>(items: readonly T[]): T[]
  /** Index chosen with probability proportional to its weight. Weights must be >= 0, at least one > 0. */
  weightedIndex(weights: readonly number[]): number
  /** A new independent Rng derived from this one (handy for sub-generators). */
  fork(): Rng
}

/** Raw mulberry32 step function. Returns a function producing floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createRng(seed: number): Rng {
  const next = mulberry32(seed)
  const rng: Rng = {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1))
    },
    chance(p) {
      return next() < p
    },
    pick(items) {
      if (items.length === 0) throw new Error('rng.pick: empty array')
      return items[Math.floor(next() * items.length)]
    },
    shuffle(items) {
      const out = items.slice()
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        const tmp = out[i]
        out[i] = out[j]
        out[j] = tmp
      }
      return out
    },
    weightedIndex(weights) {
      let total = 0
      for (const w of weights) total += Math.max(0, w)
      if (total <= 0) throw new Error('rng.weightedIndex: no positive weight')
      let r = next() * total
      for (let i = 0; i < weights.length; i++) {
        r -= Math.max(0, weights[i])
        if (r < 0) return i
      }
      // Floating point edge: return the last positive weight.
      for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i
      return 0
    },
    fork() {
      return createRng(Math.floor(next() * 4294967296))
    },
  }
  return rng
}

/** Stable 32-bit hash of a string (FNV-1a with a final avalanche). Use it to derive seeds from text. */
export function hashString(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** A fresh non-deterministic seed, for free play. */
export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return crypto.getRandomValues(new Uint32Array(1))[0]
  }
  return Math.floor(Math.random() * 4294967296) >>> 0
}
