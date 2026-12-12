import type { Level } from './types'
import type { LevelState } from './storage'

/** Two consecutive results at or above this raise the level. */
export const UP_THRESHOLD = 0.85
/** Two consecutive results below this lower the level. */
export const DOWN_THRESHOLD = 0.5
export const STREAK = 2

export function initialLevelState(): LevelState {
  return { level: 1, up: 0, down: 0 }
}

/**
 * Pure staircase step. A middling score (0.5 <= s < 0.85) resets both streaks.
 * Streaks reset after any level change.
 */
export function applyScore(state: LevelState, score: number): { state: LevelState; change: -1 | 0 | 1 } {
  let { level, up, down } = state
  if (score >= UP_THRESHOLD) {
    up += 1
    down = 0
  } else if (score < DOWN_THRESHOLD) {
    down += 1
    up = 0
  } else {
    up = 0
    down = 0
  }
  let change: -1 | 0 | 1 = 0
  if (up >= STREAK) {
    up = 0
    if (level < 5) {
      level = (level + 1) as Level
      change = 1
    }
  } else if (down >= STREAK) {
    down = 0
    if (level > 1) {
      level = (level - 1) as Level
      change = -1
    }
  }
  return { state: { level, up, down }, change }
}
