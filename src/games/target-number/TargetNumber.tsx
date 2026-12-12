import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { UndoIcon } from '../../ui/icons'
import { CONFIG, formatStep, makeRound, roundScore } from './generator'
import { combine, OPS, type Op, type Step } from './solver'
import './target-number.css'

interface Board {
  /** One slot per starting number; a used slot is null. Positions never move. */
  slots: (number | null)[]
  /** True where the slot holds a result the player built. */
  built: boolean[]
  steps: Step[]
}

interface Outcome {
  best: number
  distance: number
  timedOut: boolean
}

function fresh(numbers: number[]): Board {
  return { slots: numbers.slice(), built: numbers.map(() => false), steps: [] }
}

export function TargetNumber({ level, seed, paused, onFinish }: GameProps) {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const puzzles = useMemo(() => makeRound(level, createRng(seed)), [seed, level])
  const clock = useActiveClock(paused, 200)
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<Board[]>(() => [fresh(puzzles[0].numbers)])
  const [selected, setSelected] = useState<number | null>(null)
  const [op, setOp] = useState<Op | null>(null)
  const [message, setMessage] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [distances, setDistances] = useState<(number | null)[]>([])
  const startedAt = useRef(0)
  const done = useRef(false)

  const puzzle = puzzles[index]
  const board = history[history.length - 1]
  const left = Math.max(0, cfg.timeMs - (clock.elapsed - startedAt.current))

  const closest = (b: Board) => {
    let best = -1
    for (const v of b.slots) if (v !== null && (best < 0 || Math.abs(v - puzzle.target) < Math.abs(best - puzzle.target))) best = v
    return best
  }

  const settle = (b: Board, timedOut: boolean) => {
    if (outcome) return
    const best = closest(b)
    const distance = Math.abs(best - puzzle.target)
    setOutcome({ best, distance, timedOut })
    setDistances((d) => [...d, distance])
    setSelected(null)
    setOp(null)
    setMessage('')
  }

  // Time up: the closest number on the board counts.
  useEffect(() => {
    if (!outcome && left <= 0 && !paused) settle(board, true)
  }, [left])

  const next = () => {
    if (paused || !outcome) return
    if (index === puzzles.length - 1) {
      if (done.current) return
      done.current = true
      const exact = distances.filter((d) => d === 0).length
      const near = distances.filter((d) => d !== null && d > 0 && d <= cfg.close).length
      onFinish({
        completed: true,
        score: roundScore(level, distances),
        mistakes: distances.length - exact,
        summary: `${exact} of ${puzzles.length} exact${near ? `, ${near} close` : ''}.`,
      })
      return
    }
    const n = index + 1
    setIndex(n)
    setHistory([fresh(puzzles[n].numbers)])
    setOutcome(null)
    startedAt.current = clock.now()
  }

  const tapTile = (slot: number) => {
    if (paused || outcome || board.slots[slot] === null) return
    setMessage('')
    if (selected === null) return setSelected(slot)
    if (selected === slot) {
      setSelected(null)
      setOp(null)
      return
    }
    if (!op) return setSelected(slot)
    const x = board.slots[selected]!
    const y = board.slots[slot]!
    const r = combine(x, y, op)
    if (r === null) {
      setMessage(op === '÷' ? 'That does not divide into a whole number.' : 'Results must stay above zero.')
      return
    }
    const slots = board.slots.slice()
    const built = board.built.slice()
    slots[selected] = null
    slots[slot] = r
    built[selected] = false
    built[slot] = true
    const nb: Board = { slots, built, steps: [...board.steps, { a: Math.max(x, y), op, b: Math.min(x, y), result: r }] }
    setHistory([...history, nb])
    setOp(null)
    if (r === puzzle.target) {
      settle(nb, false)
      return
    }
    setSelected(slot)
  }

  const tapOp = (o: Op) => {
    if (paused || outcome) return
    if (selected === null) return setMessage('Pick a number first.')
    setMessage('')
    setOp(op === o ? null : o)
  }

  const undo = () => {
    if (paused || outcome || history.length < 2) return
    setHistory(history.slice(0, -1))
    setSelected(null)
    setOp(null)
    setMessage('')
  }
  const reset = () => {
    if (paused || outcome || history.length < 2) return
    setHistory(history.slice(0, 1))
    setSelected(null)
    setOp(null)
    setMessage('')
  }

  const secs = Math.ceil(left / 1000)
  const shownSteps = outcome && outcome.distance > 0 ? puzzle.solution : board.steps
  return (
    <div class="tn">
      <div class="tn-head">
        <div class="tn-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${outcome ? 0 : left / cfg.timeMs})` }} />
        </div>
        <div class="tn-counts">
          <span>
            Target {index + 1} of {puzzles.length}
          </span>
          <span class="tn-left" role="timer" aria-label="Seconds left">
            {outcome ? ' ' : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}
          </span>
        </div>
      </div>

      <div class="tn-top">
        <div class={`tn-target${outcome ? (outcome.distance === 0 ? ' is-exact' : ' is-miss') : ''}`}>
          <span class="tn-target-label">Target</span>
          <span class="tn-target-value" data-testid="tn-target">
            {puzzle.target}
          </span>
        </div>

        <div class="tn-steps" aria-live="polite">
          {outcome && outcome.distance > 0 && <p class="tn-steps-title">One way to get there</p>}
          {shownSteps.length === 0 && !outcome && <p class="tn-steps-hint">Tap a number, an operation, then another number.</p>}
          {shownSteps.map((s, k) => (
            <p key={k} class="tn-step">
              {formatStep(s)}
            </p>
          ))}
        </div>
      </div>

      {outcome ? (
        <div class="tn-outcome" data-testid="tn-outcome">
          <p class={`tn-verdict${outcome.distance === 0 ? ' is-exact' : ''}`}>
            {outcome.distance === 0 ? 'Exact.' : `${outcome.timedOut ? 'Time. ' : ''}Closest: ${outcome.best}, ${outcome.distance} away.`}
          </p>
          <Button variant="primary" block onClick={next} data-testid="tn-next">
            {index === puzzles.length - 1 ? 'See result' : 'Next target'}
          </Button>
        </div>
      ) : (
        <div class="tn-play">
          <div class="tn-tiles">
            {board.slots.map((v, slot) =>
              v === null ? (
                <span key={slot} class="tn-tile is-empty" aria-hidden="true" />
              ) : (
                <button
                  key={slot}
                  type="button"
                  class={`tn-tile${selected === slot ? ' is-selected' : ''}${board.built[slot] ? ' is-built' : ''}`}
                  data-slot={slot}
                  aria-pressed={selected === slot}
                  disabled={paused}
                  onClick={() => tapTile(slot)}
                >
                  {v}
                </button>
              ),
            )}
          </div>
          <div class="tn-ops">
            {OPS.map((o) => (
              <button
                key={o}
                type="button"
                class={`tn-op${op === o ? ' is-active' : ''}`}
                data-op={o}
                aria-pressed={op === o}
                aria-label={{ '+': 'Plus', '−': 'Minus', '×': 'Times', '÷': 'Divided by' }[o]}
                disabled={paused || selected === null}
                onClick={() => tapOp(o)}
              >
                {o}
              </button>
            ))}
          </div>
          <p class="tn-message" role="status">
            {message || ' '}
          </p>
          <div class="tn-actions">
            <Button size="sm" onClick={undo} disabled={paused || history.length < 2} aria-label="Undo">
              <UndoIcon size={20} /> Undo
            </Button>
            <Button size="sm" onClick={reset} disabled={paused || history.length < 2}>
              Reset
            </Button>
            <Button size="sm" variant="primary" onClick={() => settle(board, false)} disabled={paused} data-testid="tn-done">
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
