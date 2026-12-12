import { shortestPath, type Lexicon } from './engine'
import { ladderScore, LEVELS, puzzleScore, type Ladder } from './generator'
import type { Level } from '../../lib/types'

export type LadderStatus = 'play' | 'solved' | 'revealed'

/** Everything needed to resume, including the puzzle itself. JSON-safe. */
export interface LadderState {
  v: 1
  level: Level
  ladders: Ladder[]
  /** Index of the ladder on screen. */
  idx: number
  /** Per ladder: the words entered after the start word (the last may be the end word). */
  chains: string[][]
  hints: number[]
  /** Per ladder: rejected attempts (not a word). */
  bad: number[]
  status: LadderStatus[]
  elapsedMs: number
}

export type MoveResult = 'ok' | 'solved' | 'invalid' | 'used' | 'same'

export function newState(level: Level, ladders: Ladder[]): LadderState {
  return {
    v: 1,
    level,
    ladders,
    idx: 0,
    chains: ladders.map(() => []),
    hints: ladders.map(() => 0),
    bad: ladders.map(() => 0),
    status: ladders.map(() => 'play'),
    elapsedMs: 0,
  }
}

export function isState(x: unknown): x is LadderState {
  const s = x as LadderState
  return !!s && typeof s === 'object' && s.v === 1 && Array.isArray(s.ladders) && Array.isArray(s.chains) && s.ladders.length > 0
}

export function currentWord(s: LadderState, i = s.idx): string {
  const c = s.chains[i]
  return c.length ? c[c.length - 1] : s.ladders[i].start
}

function withLadder(s: LadderState, i: number, patch: { chain?: string[]; hints?: number; bad?: number; status?: LadderStatus }): LadderState {
  const set = <T,>(arr: T[], v: T | undefined) => (v === undefined ? arr : arr.map((x, j) => (j === i ? v : x)))
  return {
    ...s,
    chains: set(s.chains, patch.chain),
    hints: set(s.hints, patch.hints),
    bad: set(s.bad, patch.bad),
    status: set(s.status, patch.status),
  }
}

/** Change letter `pos` of the current word to `letter`. */
export function move(s: LadderState, lex: Lexicon, pos: number, letter: string): { state: LadderState; result: MoveResult } {
  const i = s.idx
  if (s.status[i] !== 'play') return { state: s, result: 'same' }
  const cur = currentWord(s)
  if (pos < 0 || pos >= cur.length || cur[pos] === letter) return { state: s, result: 'same' }
  const word = cur.slice(0, pos) + letter + cur.slice(pos + 1)
  if (!lex.tier.has(word)) return { state: withLadder(s, i, { bad: s.bad[i] + 1 }), result: 'invalid' }
  if (word === s.ladders[i].start || s.chains[i].includes(word)) return { state: s, result: 'used' }
  const chain = [...s.chains[i], word]
  const solved = word === s.ladders[i].end
  return { state: withLadder(s, i, { chain, status: solved ? 'solved' : 'play' }), result: solved ? 'solved' : 'ok' }
}

export function undo(s: LadderState): LadderState {
  const i = s.idx
  if (s.status[i] !== 'play' || !s.chains[i].length) return s
  return withLadder(s, i, { chain: s.chains[i].slice(0, -1) })
}

/** The next word on a shortest path from the current word, preferring common words. */
export function hintWord(s: LadderState, lex: Lexicon): string | null {
  const l = s.ladders[s.idx]
  const from = currentWord(s)
  const tier = LEVELS[s.level].pathTier
  const path = shortestPath(lex, from, l.end, tier) ?? shortestPath(lex, from, l.end, 4)
  return path && path.length > 1 ? path[1] : null
}

/** Plays the hint word as a move and counts the hint. */
export function hint(s: LadderState, lex: Lexicon): { state: LadderState; result: MoveResult } {
  const i = s.idx
  if (s.status[i] !== 'play') return { state: s, result: 'same' }
  const w = hintWord(s, lex)
  if (!w) return { state: s, result: 'same' }
  // If the hint word is already in the chain (player wandered in a loop), cut back to it.
  const at = s.chains[i].indexOf(w)
  const chain = at >= 0 ? s.chains[i].slice(0, at + 1) : [...s.chains[i], w]
  const solved = w === s.ladders[i].end
  const next = withLadder(s, i, { chain, hints: s.hints[i] + 1, status: solved ? 'solved' : 'play' })
  return { state: next, result: solved ? 'solved' : 'ok' }
}

export function reveal(s: LadderState): LadderState {
  const i = s.idx
  if (s.status[i] !== 'play') return s
  return withLadder(s, i, { chain: s.ladders[i].path.slice(1), status: 'revealed' })
}

export function nextLadder(s: LadderState): LadderState {
  return s.idx < s.ladders.length - 1 ? { ...s, idx: s.idx + 1 } : s
}

export function allDone(s: LadderState): boolean {
  return s.status.every((x) => x !== 'play')
}

/** Moves used on ladder i. */
export function moves(s: LadderState, i = s.idx): number {
  return s.chains[i].length
}

export function partScore(s: LadderState, i: number): number {
  const base = ladderScore(s.ladders[i].par, moves(s, i), s.hints[i], s.status[i] === 'solved')
  if (s.status[i] !== 'solved') return 0
  return Math.max(0.2, base - Math.min(0.2, 0.02 * s.bad[i]))
}

export function score(s: LadderState): number {
  return puzzleScore(s.ladders.map((_, i) => partScore(s, i)))
}
