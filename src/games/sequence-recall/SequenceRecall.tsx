import { useEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import type { GameProps } from '../../lib/types'
import { SquareGrid } from '../../ui/Grid'
import { CONFIG, LEAD_MS, litAt, makeSequence, RESULT_MS, rightBeforeError, showDuration } from './generator'
import { spanScore, spanStart, spanStep, type SpanState } from './span'
import './sequence-recall.css'

type Phase = 'show' | 'input' | 'result'

interface Trial {
  side: number
  sequence: number[]
}

const FLASH_MS = 220

export function SequenceRecall({ level, seed, paused, onFinish }: GameProps) {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const clock = useActiveClock(paused, 50)
  const [span, setSpan] = useState<SpanState>(() => spanStart(cfg))
  const [trial, setTrial] = useState<Trial>(() => newTrial(spanStart(cfg)))
  const [phase, setPhase] = useState<Phase>('show')
  const [taps, setTaps] = useState<number[]>([])
  const [flash, setFlash] = useState<{ cell: number; at: number } | null>(null)
  const [wrong, setWrong] = useState<number | null>(null)
  const [missedTrials, setMissedTrials] = useState(0)
  const phaseStart = useRef(0)
  const done = useRef(false)

  function newTrial(s: SpanState): Trial {
    const side = cfg.grid(s.length)
    return { side, sequence: makeSequence(seed, side, s.length, s.misses) }
  }

  const inPhase = clock.elapsed - phaseStart.current
  const go = (p: Phase) => {
    phaseStart.current = clock.now()
    setPhase(p)
  }

  const endTrial = (right: number, wrongCell: number | null) => {
    setWrong(wrongCell)
    if (wrongCell !== null) setMissedTrials((m) => m + 1)
    setSpan((s) => spanStep(cfg, s, right))
    go('result')
  }

  useEffect(() => {
    if (paused || done.current) return
    if (phase === 'show' && inPhase - LEAD_MS >= showDuration(cfg, trial.sequence.length)) go('input')
    else if (phase === 'result' && inPhase >= RESULT_MS) {
      if (span.over) {
        done.current = true
        const best = span.longest
        onFinish({
          completed: true,
          score: spanScore(cfg, span),
          mistakes: missedTrials,
          summary: best
            ? `Longest sequence: ${best}. Target for this level: ${cfg.target}.`
            : `No sequence completed. Target for this level: ${cfg.target}.`,
        })
        return
      }
      setTrial(newTrial(span))
      setTaps([])
      setWrong(null)
      setFlash(null)
      go('show')
    }
  }, [clock.elapsed])

  const tap = (cell: number) => {
    if (paused || phase !== 'input' || done.current) return
    const expected = trial.sequence[taps.length]
    const next = [...taps, cell]
    setTaps(next)
    setFlash({ cell, at: clock.now() })
    if (cell !== expected) endTrial(rightBeforeError(trial.sequence, next), cell)
    else if (next.length === trial.sequence.length) endTrial(next.length, null)
  }

  const lit = phase === 'show' ? litAt(cfg, trial.sequence, inPhase - LEAD_MS) : -1
  const flashing = flash && clock.elapsed - flash.at < FLASH_MS ? flash.cell : -1
  const ok = phase === 'result' && wrong === null
  const status =
    phase === 'show'
      ? 'Watch'
      : phase === 'input'
        ? `Your turn · ${taps.length} of ${trial.sequence.length}`
        : ok
          ? 'Correct'
          : 'Not that one'

  const cellClass = (i: number) => {
    let c = 'sr-cell'
    if (i === lit) c += ' is-lit'
    if (phase === 'input' && i === flashing) c += ' is-tap'
    if (phase === 'result') {
      const order = trial.sequence.indexOf(i)
      if (ok && order >= 0) c += ' is-ok'
      if (!ok && i === wrong) c += ' is-wrong'
      if (!ok && i === trial.sequence[taps.length - 1]) c += ' is-expected'
    }
    return c
  }

  return (
    <div class="sr">
      <div class="sr-head">
        <span class="sr-len">Length {trial.sequence.length}</span>
        <span class={`sr-status is-${phase}${ok ? ' is-ok' : ''}`} aria-live="polite" data-testid="sr-status">
          {status}
        </span>
        <span class="sr-best">Best {span.longest || '–'}</span>
      </div>
      <div class="sr-stage">
        <SquareGrid
          size={trial.side}
          class={`sr-grid sr-side-${trial.side}`}
          label="Grid"
          renderCell={(i) => (
            <button
              key={i}
              type="button"
              class={cellClass(i)}
              data-cell={i}
              data-lit={i === lit ? '1' : undefined}
              aria-label={`Cell ${i + 1}`}
              disabled={paused || phase !== 'input'}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return
                e.preventDefault()
                tap(i)
              }}
              onClick={(e) => e.detail === 0 && tap(i)}
            >
              {phase === 'result' && (ok ? trial.sequence.indexOf(i) >= 0 : i === trial.sequence[taps.length - 1])
                ? trial.sequence.indexOf(i) + 1
                : ''}
            </button>
          )}
        />
      </div>
      <div class="sr-dots" aria-hidden="true">
        {trial.sequence.map((_, k) => (
          <span key={k} class={k < taps.length ? (phase === 'result' && !ok && k === taps.length - 1 ? 'is-wrong' : 'is-done') : ''} />
        ))}
      </div>
    </div>
  )
}
