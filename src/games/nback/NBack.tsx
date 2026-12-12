import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { SquareGrid } from '../../ui/Grid'
import { CONFIG, LEAD_IN_MS, makeSequence, nbackScore, tally } from './generator'
import './nback.css'

type Feedback = 'hit' | 'false' | 'miss' | null

export function NBack({ level, seed, paused, onFinish }: GameProps) {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const seq = useMemo(() => makeSequence(cfg.n, cfg.trials, createRng(seed)), [seed, level])
  const clock = useActiveClock(paused, 50)
  const responded = useRef(new Set<number>())
  const [, force] = useState(0)
  const [missed, setMissed] = useState<number | null>(null)
  const done = useRef(false)

  const t = clock.elapsed - LEAD_IN_MS
  const trial = t < 0 ? -1 : Math.floor(t / cfg.intervalMs)
  const lit = trial >= 0 && trial < cfg.trials && t % cfg.intervalMs < cfg.showMs ? seq.positions[trial] : -1
  const over = trial >= cfg.trials

  // When a trial ends, note a missed match for quiet feedback.
  const lastTrial = useRef(-1)
  useEffect(() => {
    if (trial === lastTrial.current) return
    const prev = lastTrial.current
    lastTrial.current = trial
    if (prev >= 0 && seq.targets[prev] && !responded.current.has(prev)) setMissed(trial)
    else setMissed(null)
  }, [trial])

  useEffect(() => {
    if (!over || done.current) return
    done.current = true
    const r = tally(seq, responded.current)
    onFinish({
      completed: true,
      score: nbackScore(r),
      mistakes: r.falseAlarms + r.misses,
      durationMs: LEAD_IN_MS + cfg.trials * cfg.intervalMs,
      summary: `${r.hits} of ${r.targets} matches caught, ${r.falseAlarms} false alarm${r.falseAlarms === 1 ? '' : 's'}.`,
    })
  }, [over])

  const match = () => {
    if (paused || trial < 0 || over || responded.current.has(trial)) return
    responded.current.add(trial)
    force((n) => n + 1)
  }
  const live = useRef(match)
  live.current = match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'm') {
        e.preventDefault()
        live.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pressed = trial >= 0 && responded.current.has(trial)
  const feedback: Feedback = pressed ? (seq.targets[trial] ? 'hit' : 'false') : missed === trial && trial >= 0 ? 'miss' : null
  const feedbackText = { hit: 'Match', false: 'Not a match', miss: 'Missed a match', none: ' ' }[feedback ?? 'none']

  return (
    <div class="nb">
      <div class="nb-head">
        <span class="nb-n">{cfg.n}-back</span>
        <span class="nb-count" data-testid="nb-trial">
          {trial < 0 ? 'Get ready' : `${Math.min(trial + 1, cfg.trials)} / ${cfg.trials}`}
        </span>
      </div>
      <div class="nb-stage">
        <SquareGrid
          size={3}
          class="nb-grid"
          label="Positions"
          renderCell={(i) => <div key={i} class={i === lit ? 'nb-cell is-lit' : 'nb-cell'} data-lit={i === lit ? '1' : undefined} />}
        />
      </div>
      <p class={`nb-feedback is-${feedback ?? 'none'}`} aria-live="polite">
        {feedbackText}
      </p>
      <button
        type="button"
        class={`nb-match${pressed ? ` is-${feedback}` : ''}`}
        data-testid="nb-match"
        disabled={paused || trial < 0 || over}
        onPointerDown={(e) => {
          e.preventDefault()
          match()
        }}
        onClick={(e) => e.detail === 0 && match()}
      >
        Match
      </button>
    </div>
  )
}
