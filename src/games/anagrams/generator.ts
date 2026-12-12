import type { Rng } from '../../lib/rng'
import type { Level } from '../../lib/types'

/** Accepted words (3-8 letters; 3-letter words only help spot inflections) -> tier (1-3 common, 4 validation only), plus an anagram index. */
export interface AnagramLexicon {
  tier: Map<string, number>
  /** sorted letters -> every accepted word with exactly those letters */
  byKey: Map<string, string[]>
  /** `${len}:${tier}` -> base-form words that may be puzzle targets */
  targets: Map<string, string[]>
  /** Licence notice of the word data (kept with the data in the bundle). */
  notice?: string
}

export const ROUND_MS = 120_000

export const sortKey = (w: string) => w.split('').sort().join('')

/**
 * Crude inflection test so targets are base words ("garden", not "gardens").
 * Copied from word-ladder/engine.ts to keep the games independent.
 */
export function looksInflected(w: string, has: (x: string) => boolean): boolean {
  const n = w.length
  if (w.endsWith('s') && !w.endsWith('ss') && has(w.slice(0, -1))) return true
  if (w.endsWith('es') && has(w.slice(0, -2))) return true
  if (w.endsWith('ies') && has(w.slice(0, -3) + 'y')) return true
  if (w.endsWith('ied') && has(w.slice(0, -3) + 'y')) return true
  if (w.endsWith('ed') && (has(w.slice(0, -2)) || has(w.slice(0, -1)))) return true
  if (w.endsWith('ed') && n > 4 && w[n - 3] === w[n - 4] && has(w.slice(0, -3))) return true
  if (w.endsWith('ing') && (has(w.slice(0, -3)) || has(w.slice(0, -3) + 'e') || (n > 5 && w[n - 4] === w[n - 5] && has(w.slice(0, -4))))) return true
  if (w.endsWith('er') && (has(w.slice(0, -2)) || has(w.slice(0, -1)))) return true
  if (w.endsWith('est') && (has(w.slice(0, -3)) || has(w.slice(0, -2)))) return true
  if (w.endsWith('ly') && (has(w.slice(0, -2)) || has(w.slice(0, -3) + 'le'))) return true
  if ((w.endsWith('ier') || w.endsWith('ily')) && has(w.slice(0, -3) + 'y')) return true
  if (w.endsWith('iest') && has(w.slice(0, -4) + 'y')) return true
  if ((w.endsWith('er') || w.endsWith('est')) && n > 5 && has(w.slice(0, w.endsWith('er') ? -3 : -4)) && w[n - (w.endsWith('er') ? 3 : 4)] === w[n - (w.endsWith('er') ? 4 : 5)]) return true
  return false
}

export function makeLexicon(tiers: readonly string[]): AnagramLexicon {
  const tier = new Map<string, number>()
  tiers.forEach((t, i) => {
    for (const w of t.split(' ')) if (w) tier.set(w, i + 1)
  })
  const byKey = new Map<string, string[]>()
  for (const w of tier.keys()) {
    const k = sortKey(w)
    const list = byKey.get(k)
    if (list) list.push(w)
    else byKey.set(k, [w])
  }
  const has = (x: string) => tier.has(x)
  const targets = new Map<string, string[]>()
  for (const [w, t] of tier) {
    if (t > 3 || w.length < 4 || looksInflected(w, has)) continue
    // A target needs at least one ordering of its letters that is not a word.
    const k = `${w.length}:${t}`
    const list = targets.get(k)
    if (list) list.push(w)
    else targets.set(k, [w])
  }
  for (const list of targets.values()) list.sort()
  return { tier, byKey, targets }
}

interface Pool {
  len: number
  tier: number
  weight: number
}

export interface LevelSpec {
  pools: readonly Pool[]
  /** Solved words in a round for full marks. */
  target: number
}

/** Longer words and rarer tiers as the level rises. */
export const LEVELS: Record<Level, LevelSpec> = {
  1: { pools: [{ len: 4, tier: 1, weight: 7 }, { len: 5, tier: 1, weight: 3 }], target: 12 },
  2: { pools: [{ len: 5, tier: 1, weight: 4 }, { len: 5, tier: 2, weight: 3 }, { len: 6, tier: 1, weight: 3 }], target: 9 },
  3: { pools: [{ len: 6, tier: 1, weight: 3 }, { len: 6, tier: 2, weight: 4 }, { len: 7, tier: 1, weight: 3 }], target: 7 },
  4: { pools: [{ len: 7, tier: 1, weight: 3 }, { len: 7, tier: 2, weight: 4 }, { len: 8, tier: 2, weight: 3 }], target: 5 },
  5: { pools: [{ len: 8, tier: 1, weight: 2 }, { len: 8, tier: 2, weight: 3 }, { len: 7, tier: 3, weight: 2 }, { len: 8, tier: 3, weight: 3 }], target: 4 },
}

export interface Anagram {
  word: string
  /** The scrambled letters, never itself an accepted word. */
  letters: string[]
}

/** True when `guess` uses exactly the given letters and is an accepted word. */
export function isAnswer(lex: AnagramLexicon, letters: readonly string[], guess: string): boolean {
  return guess.length === letters.length && sortKey(guess) === sortKey(letters.join('')) && lex.tier.has(guess)
}

/** Other accepted common words (tier <= 3) made of the same letters. */
export function alternatives(lex: AnagramLexicon, word: string): string[] {
  return (lex.byKey.get(sortKey(word)) ?? []).filter((w) => w !== word && (lex.tier.get(w) ?? 9) <= 3).sort()
}

export function scramble(lex: AnagramLexicon, word: string, rng: Rng): string[] | null {
  for (let i = 0; i < 40; i++) {
    const letters = rng.shuffle(word.split(''))
    const s = letters.join('')
    // Not a word, and not starting with the answer's first two letters (too easy).
    if (!lex.tier.has(s) && s.slice(0, 2) !== word.slice(0, 2)) return letters
  }
  for (let i = 0; i < 40; i++) {
    const letters = rng.shuffle(word.split(''))
    if (!lex.tier.has(letters.join(''))) return letters
  }
  return null
}

/** One anagram for the level, avoiding words (and letter sets) already used. */
export function nextAnagram(level: Level, rng: Rng, lex: AnagramLexicon, used: Set<string>): Anagram {
  const spec = LEVELS[level]
  for (let attempt = 0; attempt < 200; attempt++) {
    const pool = spec.pools[rng.weightedIndex(spec.pools.map((p) => p.weight))]
    const list = lex.targets.get(`${pool.len}:${pool.tier}`)
    if (!list?.length) continue
    const word = rng.pick(list)
    const key = sortKey(word)
    if (used.has(key)) continue
    const letters = scramble(lex, word, rng)
    if (!letters) continue
    used.add(key)
    return { word, letters }
  }
  throw new Error('anagrams: could not find a word')
}

/** A whole round's worth of anagrams (more than anyone solves in the time). */
export function makeRound(level: Level, rng: Rng, lex: AnagramLexicon, count = 40): Anagram[] {
  const used = new Set<string>()
  return Array.from({ length: count }, () => nextAnagram(level, rng, lex, used))
}

/** min(1, solved / target) x accuracy, where skipping a word counts against accuracy. */
export function roundScore(level: Level, solved: number, skipped: number): number {
  if (solved <= 0) return 0
  return Math.min(1, solved / LEVELS[level].target) * (solved / (solved + skipped))
}
