import { useEffect, useRef, useState } from 'preact/hooks'
import { getState, subscribe, type AppState } from './storage'

/** Re-renders the component whenever stored state changes. */
export function useAppState(): AppState {
  const [state, setState] = useState(getState)
  useEffect(() => subscribe(setState), [])
  return state
}

export interface ActiveClock {
  /** Active (unpaused) milliseconds, updated every `tickMs`. Re-renders on each tick. */
  elapsed: number
  /** Exact active milliseconds right now, without waiting for a tick. */
  now(): number
}

/**
 * A clock that only runs while `paused` is false. Games use it for countdowns
 * and pacing so the shell's pause button (and backgrounding) just works.
 * `startAt` lets a resumed game continue from a stored value.
 * Pass `running = false` to keep it at zero until the game really starts.
 */
export function useActiveClock(paused: boolean, tickMs = 250, startAt = 0, running = true): ActiveClock {
  const base = useRef(startAt)
  const since = useRef<number | null>(null)
  const [elapsed, setElapsed] = useState(startAt)
  const active = running && !paused

  const read = () => base.current + (since.current === null ? 0 : performance.now() - since.current)

  useEffect(() => {
    if (!active) return
    since.current = performance.now()
    const id = setInterval(() => setElapsed(read()), tickMs)
    return () => {
      base.current = read()
      since.current = null
      clearInterval(id)
      setElapsed(base.current)
    }
  }, [active, tickMs])

  return { elapsed, now: read }
}
