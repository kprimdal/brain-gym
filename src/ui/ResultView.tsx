import type { ComponentChildren } from 'preact'
import { formatDuration } from '../lib/dates'

export interface ResultViewProps {
  title: string
  gameName: string
  level: number
  score: number
  durationMs: number
  mistakes?: number
  summary?: string
  /** Quiet one-liner about the level, e.g. "Level 3 next time." */
  note?: string
  /** Action buttons. */
  children?: ComponentChildren
}

/** End-of-game screen. Plain figures, no fanfare. */
export function ResultView({ title, gameName, level, score, durationMs, mistakes, summary, note, children }: ResultViewProps) {
  return (
    <section class="result" aria-live="polite">
      <p class="result-kicker">
        {gameName} · Level {level}
      </p>
      <h1 class="result-title">{title}</h1>
      {summary && <p class="result-summary">{summary}</p>}
      <dl class="result-figures">
        <div>
          <dt>Score</dt>
          <dd data-testid="result-score">{Math.round(score * 100)}%</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatDuration(durationMs)}</dd>
        </div>
        {mistakes !== undefined && (
          <div>
            <dt>Mistakes</dt>
            <dd>{mistakes}</dd>
          </div>
        )}
      </dl>
      {note && <p class="result-note">{note}</p>}
      <div class="result-actions">{children}</div>
    </section>
  )
}
