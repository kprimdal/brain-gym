import type { Rng } from '../../lib/rng'
import type { Level } from '../../lib/types'
import { distances, looksInflected, shortestPath, type Lexicon } from './engine'

/**
 * A puzzle is three ladders. For each, `par` is the true shortest number of
 * moves over EVERY word the game accepts (tier 1-4), and a path of that
 * length also exists using only common words (tier <= pathTier), so par is
 * both unbeatable and findable. `path` is one such common shortest path.
 */
export interface Ladder {
  start: string
  end: string
  par: number
  path: string[]
}

export interface LevelSpec {
  len: number
  pars: readonly number[]
  /** Highest tier allowed on the par path (and for hints). */
  pathTier: number
}

export const LEVELS: Record<Level, LevelSpec> = {
  1: { len: 3, pars: [3, 3, 4], pathTier: 2 },
  2: { len: 4, pars: [3, 4, 4], pathTier: 2 },
  3: { len: 4, pars: [4, 5, 5], pathTier: 2 },
  4: { len: 5, pars: [4, 5, 5], pathTier: 3 },
  5: { len: 5, pars: [5, 6, 7], pathTier: 3 },
}

const endpointCache = new WeakMap<Lexicon, Map<number, string[]>>()

/** Common base words of a length that may start or end a ladder. */
export function endpoints(lex: Lexicon, len: number): string[] {
  let byLen = endpointCache.get(lex)
  if (!byLen) endpointCache.set(lex, (byLen = new Map()))
  let list = byLen.get(len)
  if (!list) {
    const has = (x: string) => lex.tier.has(x)
    list = [...lex.tier]
      .filter(([w, t]) => w.length === len && t <= 2 && !looksInflected(w, has))
      .map(([w]) => w)
      .sort()
    byLen.set(len, list)
  }
  return list
}

function findLadder(lex: Lexicon, spec: LevelSpec, par: number, rng: Rng, avoid: Set<string>): Ladder {
  const ends = endpoints(lex, spec.len)
  const endSet = new Set(ends)
  for (let attempt = 0; attempt < 400; attempt++) {
    const start = rng.pick(ends)
    if (avoid.has(start)) continue
    const dc = distances(lex, start, spec.pathTier, par)
    const cands: string[] = []
    for (const [w, d] of dc) if (d === par && endSet.has(w) && !avoid.has(w)) cands.push(w)
    if (!cands.length) continue
    const df = distances(lex, start, 4, par)
    const good = cands.filter((w) => df.get(w) === par)
    if (!good.length) continue
    const end = rng.pick(good.sort())
    const path = shortestPath(lex, start, end, spec.pathTier)!
    return { start, end, par, path }
  }
  throw new Error(`word-ladder: no ladder of ${par} for length ${spec.len}`)
}

export function generateLadders(level: Level, rng: Rng, lex: Lexicon): Ladder[] {
  const spec = LEVELS[level]
  const used = new Set<string>()
  return spec.pars.map((par) => {
    const l = findLadder(lex, spec, par, rng, used)
    used.add(l.start).add(l.end)
    return l
  })
}

/** Per-ladder score: par / moves, minus 0.15 per hint, floored at 0.2 for a finished ladder. Unfinished = 0. */
export function ladderScore(par: number, moves: number, hints: number, solved: boolean): number {
  if (!solved) return 0
  return Math.max(0.2, Math.min(1, par / Math.max(par, moves)) - 0.15 * hints)
}

/** Puzzle score: mean of the three ladders. */
export function puzzleScore(parts: readonly number[]): number {
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0
}
