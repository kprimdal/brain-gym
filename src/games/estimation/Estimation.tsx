import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { BackspaceIcon } from '../../ui/icons'
import { NumberPad, type PadKey } from '../../ui/NumberPad'
import { CONFIG, formatExact, makeRound, QUESTIONS, relativeError, roundScore, valueScore, type Expr } from './generator'
import './estimation.css'

const KEYS: PadKey[] = [
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => ({ key: d })),
  { key: 'back', label: <BackspaceIcon />, tone: 'muted', ariaLabel: 'Delete' },
  { key: '0' },
  { key: '000', ariaLabel: 'Three zeros' },
]
const MAX_DIGITS = 7
const FEEDBACK_MS = 1700

type Feedback =
  | { kind: 'value'; guess: number | null; exact: number; score: number }
  | { kind: 'compare'; picked: 'left' | 'right' | null; right: boolean }

export function Estimation({ level, seed, paused, onFinish }: GameProps) {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const questions = useMemo(() => makeRound(level, createRng(seed)), [seed, level])
  const clock = useActiveClock(paused, 100)
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const phaseStart = useRef(0)
  const done = useRef(false)

  const q = questions[index]
  const inPhase = clock.elapsed - phaseStart.current
  const left = Math.max(0, cfg.timeMs - inPhase)

  const answer = (fb: Feedback, score: number) => {
    setFeedback(fb)
    setScores((s) => [...s, score])
    phaseStart.current = clock.now()
  }

  const submitValue = (text: string) => {
    if (feedback || q.kind !== 'value') return
    const guess = text ? Number(text) : null
    const score = valueScore(level, guess, q.expr.value)
    answer({ kind: 'value', guess, exact: q.expr.value, score }, score)
  }
  const pick = (side: 'left' | 'right' | null) => {
    if (feedback || q.kind !== 'compare') return
    const bigger = q.left.value > q.right.value ? 'left' : 'right'
    const right = side === bigger
    answer({ kind: 'compare', picked: side, right }, right ? 1 : 0)
  }

  // Pacing: time up on a question, then a short look at the feedback.
  useEffect(() => {
    if (paused || done.current) return
    if (!feedback && left <= 0) {
      if (q.kind === 'value') submitValue(typed)
      else pick(null)
      return
    }
    if (feedback && inPhase >= FEEDBACK_MS) {
      if (index === QUESTIONS - 1) {
        done.current = true
        const close = scores.filter((s) => s === 1).length
        onFinish({
          completed: true,
          score: roundScore(scores),
          mistakes: scores.filter((s) => s === 0).length,
          summary: `${close} of ${QUESTIONS} on the mark (within ${Math.round(cfg.tolerance * 100)}%, or the right pick).`,
        })
        return
      }
      setIndex(index + 1)
      setTyped('')
      setFeedback(null)
      phaseStart.current = clock.now()
    }
  }, [clock.elapsed])

  const press = (key: string) => {
    if (paused || feedback || q.kind !== 'value') return
    if (key === 'back') return setTyped((t) => t.slice(0, -1))
    if (key === 'enter') return submitValue(typed)
    if (!/^\d+$/.test(key)) return
    const next = (typed + key).replace(/^0+/, '')
    if (next.length <= MAX_DIGITS) setTyped(next)
  }

  const live = useRef(press)
  live.current = press
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) live.current(e.key)
      else if (e.key === 'Backspace') live.current('back')
      else if (e.key === 'Enter') live.current('enter')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const secs = Math.ceil(left / 1000)
  return (
    <div class="es">
      <div class="es-head">
        <div class="es-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${feedback ? 0 : left / cfg.timeMs})` }} />
        </div>
        <div class="es-counts">
          <span>
            {index + 1} of {QUESTIONS}
          </span>
          <span>Within {Math.round(cfg.tolerance * 100)}% scores in full</span>
          <span class="es-left" role="timer" aria-label="Seconds left">
            {feedback ? ' ' : `${secs}s`}
          </span>
        </div>
      </div>

      {q.kind === 'value' ? (
        <>
          <div class="es-stage">
            <p class="es-ask">About how much is</p>
            <p class={`es-problem${q.expr.text.length > 15 ? ' is-long' : ''}`} data-testid="es-problem">
              {q.expr.text}
            </p>
            <p
              class={`es-answer${feedback?.kind === 'value' ? (feedback.score === 1 ? ' is-ok' : feedback.score === 0 ? ' is-wrong' : ' is-part') : ''}`}
              data-testid="es-answer"
            >
              {typed ? Number(typed).toLocaleString('en-US') : feedback ? '–' : ' '}
            </p>
            <p class="es-feedback" aria-live="polite">
              {feedback?.kind === 'value' ? valueLine(feedback.guess, feedback.exact) : ' '}
            </p>
          </div>
          <div class="es-input">
            <NumberPad keys={KEYS} columns={3} onPress={press} class="es-pad" disabled={paused || !!feedback} />
            <Button
              variant="primary"
              block
              onClick={() => submitValue(typed)}
              disabled={paused || !!feedback || !typed}
              data-testid="es-submit"
            >
              Submit
            </Button>
          </div>
        </>
      ) : (
        <>
          <div class="es-stage es-compare">
            <p class="es-ask">Which is larger?</p>
            <div class="es-choices">
              {(['left', 'right'] as const).map((side) => (
                <Choice
                  key={side}
                  expr={q[side]}
                  side={side}
                  feedback={feedback?.kind === 'compare' ? feedback : null}
                  bigger={(q.left.value > q.right.value ? 'left' : 'right') === side}
                  disabled={paused || !!feedback}
                  onPick={() => pick(side)}
                />
              ))}
            </div>
            <p class={`es-feedback${feedback?.kind === 'compare' ? (feedback.right ? ' is-ok' : ' is-wrong') : ''}`} aria-live="polite">
              {feedback?.kind === 'compare' ? (feedback.right ? 'Right.' : feedback.picked ? 'Not quite.' : 'Time.') : ' '}
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function valueLine(guess: number | null, exact: number): string {
  const ex = `Exact ${formatExact(exact)}`
  if (guess === null) return `${ex}. No answer.`
  const err = relativeError(guess, exact)
  const pct = err < 0.005 ? 'spot on' : `${Math.round(err * 100)}% off`
  return `${ex}, ${pct}.`
}

function Choice(props: {
  expr: Expr
  side: 'left' | 'right'
  feedback: { picked: 'left' | 'right' | null; right: boolean } | null
  bigger: boolean
  disabled: boolean
  onPick: () => void
}) {
  const { expr, side, feedback, bigger, disabled, onPick } = props
  const state = feedback ? (bigger ? ' is-bigger' : feedback.picked === side ? ' is-wrong' : '') : ''
  return (
    <button type="button" class={`es-choice${state}`} data-side={side} disabled={disabled} onClick={onPick}>
      <span class={`es-choice-text${expr.text.length > 15 ? ' is-long' : ''}`}>{expr.text}</span>
      <span class="es-choice-exact">{feedback ? `= ${formatExact(expr.value)}` : ' '}</span>
    </button>
  )
}
