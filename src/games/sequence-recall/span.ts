/**
 * Span round logic shared in shape by sequence-recall and digit-span (each
 * game keeps its own copy, as games do not share code outside src/lib and src/ui).
 *
 * A round starts two below the level's target span. A correct trial adds one
 * to the length; a miss gives one more try at the same length; two misses in a
 * row end the round. The round also ends after a success one above the target
 * or after MAX_TRIALS.
 */

export interface SpanLevel {
  start: number
  target: number
}

export interface SpanState {
  length: number
  /** Misses in a row at the current length. */
  misses: number
  /** Longest length done correctly, 0 if none yet. */
  longest: number
  /** Best fraction right on a missed trial one above `longest` (0..1). */
  partial: number
  trials: number
  over: boolean
}

export const MAX_TRIALS = 12

export function spanStart(cfg: SpanLevel): SpanState {
  return { length: cfg.start, misses: 0, longest: 0, partial: 0, trials: 0, over: false }
}

/** Next state after a trial of `state.length` items with `right` items correct before the first error. */
export function spanStep(cfg: SpanLevel, state: SpanState, right: number): SpanState {
  if (state.over) return state
  const L = state.length
  const trials = state.trials + 1
  if (right >= L) {
    const longest = Math.max(state.longest, L)
    const length = L + 1
    return { length, misses: 0, longest, partial: 0, trials, over: L >= cfg.target + 1 || trials >= MAX_TRIALS }
  }
  const misses = state.misses + 1
  const floor = Math.max(state.longest, cfg.start - 1)
  const partial = L === floor + 1 ? Math.max(state.partial, right / L) : state.partial
  return { ...state, misses, partial, trials, over: misses >= 2 || trials >= MAX_TRIALS }
}

/** Longest correct span plus the partial credit of the length above it. Lengths below the start count as done. */
export function effectiveSpan(cfg: SpanLevel, state: SpanState): number {
  return Math.max(state.longest, cfg.start - 1) + state.partial
}

/**
 * 1 at the target span, 0.85 at about 0.6 below it, 0.5 at two below, 0 at
 * four below. So reaching the target raises the level, and falling two short
 * of it lowers it.
 */
export function spanScore(cfg: SpanLevel, state: SpanState): number {
  const eff = effectiveSpan(cfg, state)
  return Math.max(0, Math.min(1, (eff - (cfg.target - 4)) / 4))
}
