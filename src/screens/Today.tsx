import { useMemo } from 'preact/hooks'
import { dayKey, formatMinutes, parseDayKey } from '../lib/dates'
import { useAppState } from '../lib/hooks'
import { currentLevel, ensureDailySession, runKey, swapDaily } from '../lib/progress'
import { GAMES, getGame } from '../lib/registry'
import { canSwap } from '../lib/session'
import { CATEGORY_LABEL } from '../lib/types'
import { CheckIcon, SwapIcon } from '../ui/icons'

export function Today() {
  const day = useMemo(() => dayKey(), [])
  // Create (or load) today's session before reading state, so the first render has it.
  useMemo(() => ensureDailySession(day), [day])
  const state = useAppState()
  const session = state.daily[day] ?? { day, slots: [] }
  const slots = session.slots
  const allDone = slots.length > 0 && slots.every((s) => s.done)
  const dateLabel = parseDayKey(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div class="today">
      <header class="screen-head">
        <p class="eyebrow">{dateLabel}</p>
        <h1>Today</h1>
      </header>

      {allDone && <Summary slots={slots} />}

      {slots.length === 0 && <p class="muted">No games available yet.</p>}

      <ol class="session" aria-label="Today's session">
        {slots.map((slot, i) => {
          const game = getGame(slot.gameId)
          if (!game) return null
          const saved = state.inProgress[runKey({ mode: 'daily', day, slot: i })]
          const swappable = canSwap(slots, i, GAMES)
          const level = saved?.level ?? currentLevel(game.id, state)
          return (
            <li key={`${i}-${slot.gameId}`} class={slot.done ? 'card session-item is-done' : 'card session-item'} data-cat={game.category} data-testid={`slot-${i}`}>
              <a class="session-main" href={slot.done ? undefined : `#/play/daily/${i}`} aria-disabled={slot.done}>
                <span class="session-meta">
                  <span class="cat-dot" />
                  {CATEGORY_LABEL[game.category]} · {slot.kind === 'long' ? 'Puzzle' : 'Drill'}
                </span>
                <span class="session-name">{game.name}</span>
                <span class="session-desc">{game.description}</span>
                <span class="session-status">
                  {slot.done ? (
                    <>
                      <CheckIcon size={18} /> Done · {Math.round((slot.score ?? 0) * 100)}% · {formatMinutes(slot.durationMs ?? 0)}
                    </>
                  ) : saved ? (
                    <span class="resume">Resume · level {level}</span>
                  ) : (
                    <>Level {level}</>
                  )}
                </span>
              </a>
              {swappable && (
                <button type="button" class="swap" onClick={() => swapDaily(day, i)} aria-label={`Swap ${game.name} for another ${slot.kind === 'long' ? 'puzzle' : 'drill'}`}>
                  <SwapIcon size={18} /> Swap
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {slots.some((_, i) => canSwap(slots, i, GAMES)) && (
        <p class="footnote">Each can be swapped once a day for another of the same kind.</p>
      )}
    </div>
  )
}

function Summary({ slots }: { slots: { gameId: string; durationMs?: number; score?: number }[] }) {
  const total = slots.reduce((sum, s) => sum + (s.durationMs ?? 0), 0)
  const cats = slots.map((s) => getGame(s.gameId)).filter(Boolean).map((g) => CATEGORY_LABEL[g!.category])
  const list = cats.length > 1 ? `${cats.slice(0, -1).join(', ')} and ${cats[cats.length - 1]}` : cats[0]
  return (
    <section class="card summary" data-testid="summary">
      <h2>Session complete</h2>
      <p class="muted">
        {formatMinutes(total)} across {list}. Free play is open in Games.
      </p>
    </section>
  )
}
