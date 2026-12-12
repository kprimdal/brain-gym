import { formatDuration } from '../lib/dates'

/** mm:ss display. Pass active milliseconds (e.g. from useActiveClock). */
export function Timer({ ms, label = 'Time' }: { ms: number; label?: string }) {
  return (
    <span class="timer" role="timer" aria-label={label}>
      {formatDuration(ms)}
    </span>
  )
}
