import type { FunctionComponent } from 'preact'

/** The five kinds of thinking. Every game belongs to exactly one. */
export type Category = 'logic' | 'numbers' | 'memory' | 'spatial' | 'words'

export const CATEGORIES: readonly Category[] = ['logic', 'numbers', 'memory', 'spatial', 'words']

export const CATEGORY_LABEL: Record<Category, string> = {
  logic: 'Logic',
  numbers: 'Numbers',
  memory: 'Memory',
  spatial: 'Spatial',
  words: 'Words',
}

/** `long`: a puzzle of roughly 5 to 15 minutes, saved and resumable. `drill`: 1 to 3 minutes. */
export type GameKind = 'long' | 'drill'

export type Level = 1 | 2 | 3 | 4 | 5

export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5]

export interface GameResult {
  /** False when the player gave up or the game ended without a solution. */
  completed: boolean
  /** 0..1. Drives the difficulty staircase: >= 0.85 twice raises the level, < 0.5 twice lowers it. */
  score: number
  /**
   * Optional. The shell measures active (unpaused) time itself, including time
   * before a resume, and stores that. Report your own figure only if you want
   * it shown instead (rarely needed).
   */
  durationMs?: number
  mistakes?: number
  /** One short line shown on the result screen, e.g. "34 correct, 92% accuracy". */
  summary?: string
}

export interface GameProps {
  level: Level
  /** Seed for the game's Rng. Same seed + level = same puzzle. */
  seed: number
  /** True while the shell's pause sheet is up (or the app is hidden). Stop timers while paused. */
  paused: boolean
  /** State previously passed to onSaveState, when resuming a long puzzle. */
  savedState?: unknown
  /** Long puzzles call this on every move with a JSON-serialisable snapshot. */
  onSaveState?: (state: unknown) => void
  /** Call exactly once when the game ends. */
  onFinish: (result: GameResult) => void
}

/** One picture in the how-to sheet: a small worked example with a line under it. */
export interface HowToFigure {
  /** Inline SVG, drawn with the shared .hf-* classes from ui.css so it follows the theme. */
  Figure: FunctionComponent
  /** One short sentence saying what the picture shows. */
  caption: string
}

export interface GameModule {
  /** Must equal the folder name under src/games/. Lowercase, a-z0-9 and dashes. */
  id: string
  name: string
  category: Category
  kind: GameKind
  /** One line for the games list. */
  description: string
  /** A few short lines, plain text. Separate paragraphs with a blank line. */
  howTo: string
  /** Optional pictures shown above the howTo text, in order. One rule per picture. */
  howToFigures?: HowToFigure[]
  Component: FunctionComponent<GameProps>
}
