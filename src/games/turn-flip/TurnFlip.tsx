import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { DRILL_MS, frame2, isoFaces, makeTrials, TARGET, turnFlipScore, type Cell2, type Cube, type Trial } from './shapes'
import './turn-flip.css'

type Flash = null | { ok: boolean; mirrored: boolean }

export function TurnFlip({ level, seed, paused, onFinish }: GameProps) {
  const trials = useMemo(() => makeTrials(level, createRng(seed)), [seed, level])
  const [i, setI] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [flash, setFlash] = useState<Flash>(null)
  const clock = useActiveClock(paused, 100)
  const done = useRef(false)
  const left = Math.max(0, DRILL_MS - clock.elapsed)
  const trial = trials[i % trials.length]

  useEffect(() => {
    if (left > 0 || done.current) return
    done.current = true
    onFinish({
      completed: true,
      score: turnFlipScore(level, correct, wrong),
      mistakes: wrong,
      durationMs: DRILL_MS,
      summary: `${correct} right, ${wrong} wrong. Target for this level: ${TARGET[level]} net.`,
    })
  }, [left])

  const answer = (mirrored: boolean) => {
    if (paused || done.current || flash) return
    const ok = mirrored === trial.mirrored
    if (ok) setCorrect((c) => c + 1)
    else setWrong((w) => w + 1)
    setFlash({ ok, mirrored: trial.mirrored })
    setTimeout(
      () => {
        setFlash(null)
        setI((n) => n + 1)
      },
      ok ? 260 : 900,
    )
  }

  const live = useRef(answer)
  live.current = answer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 's' || k === 'arrowleft') live.current(false)
      else if (k === 'm' || k === 'arrowright') live.current(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const status = flash ? (flash.ok ? 'Right' : flash.mirrored ? 'It was a mirror image' : 'It was the same figure') : ' '

  return (
    <div class="tf">
      <div class="tf-head">
        <div class="tf-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${left / DRILL_MS})` }} />
        </div>
        <div class="tf-counts">
          <span data-testid="tf-correct">{correct} right</span>
          <span>{Math.ceil(left / 1000)} s</span>
        </div>
      </div>
      <div class={`tf-stage${flash ? (flash.ok ? ' is-ok' : ' is-bad') : ''}`} data-testid="tf-stage" data-mirrored={trial.mirrored ? '1' : '0'}>
        <Figure trial={trial} side="left" key={`l${i}`} />
        <Figure trial={trial} side="right" key={`r${i}`} />
      </div>
      <p class={`tf-status${flash ? (flash.ok ? ' is-ok' : ' is-bad') : ''}`} aria-live="polite">
        {status}
      </p>
      <div class="tf-buttons">
        <button
          type="button"
          class="tf-answer"
          data-testid="tf-same"
          disabled={paused}
          onPointerDown={(e) => {
            e.preventDefault()
            answer(false)
          }}
          onClick={(e) => e.detail === 0 && answer(false)}
        >
          <SameIcon />
          Same
        </button>
        <button
          type="button"
          class="tf-answer"
          data-testid="tf-mirror"
          disabled={paused}
          onPointerDown={(e) => {
            e.preventDefault()
            answer(true)
          }}
          onClick={(e) => e.detail === 0 && answer(true)}
        >
          <MirrorIcon />
          Mirror
        </button>
      </div>
    </div>
  )
}

function Figure({ trial, side }: { trial: Trial; side: 'left' | 'right' }) {
  return (
    <div class="tf-panel">
      {trial.dim === 2 ? (
        <Flat
          cells={trial.cells}
          angle={side === 'left' ? trial.leftAngle : trial.rightAngle}
          mirrored={side === 'right' && trial.mirrored}
        />
      ) : (
        <Iso cubes={side === 'left' ? trial.left : trial.right} other={side === 'left' ? trial.right : trial.left} />
      )}
    </div>
  )
}

function Flat({ cells, angle, mirrored }: { cells: Cell2[]; angle: number; mirrored: boolean }) {
  const { cx, cy, r } = frame2(cells)
  const R = r + 0.25
  return (
    <svg class="tf-svg" viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} role="img" aria-label="Figure">
      <g transform={`rotate(${angle}) scale(${mirrored ? -1 : 1} 1) translate(${-cx} ${-cy})`}>
        {cells.map(([x, y]) => (
          <rect key={`${x},${y}`} class="tf-cell" x={x} y={y} width={1} height={1} rx={0.08} />
        ))}
      </g>
    </svg>
  )
}

function Iso({ cubes, other }: { cubes: Cube[]; other: Cube[] }) {
  // Both panels use the same scale, so neither figure looks bigger.
  const a = isoFaces(cubes)
  const b = isoFaces(other)
  const w = Math.max(a.maxX - a.minX, b.maxX - b.minX)
  const h = Math.max(a.maxY - a.minY, b.maxY - b.minY)
  const side = Math.max(w, h) + 0.6
  const x0 = (a.minX + a.maxX) / 2 - side / 2
  const y0 = (a.minY + a.maxY) / 2 - side / 2
  return (
    <svg class="tf-svg" viewBox={`${x0} ${y0} ${side} ${side}`} role="img" aria-label="Figure of cubes">
      {a.faces.map((f, k) => (
        <polygon key={k} class={`tf-face is-${f.shade}`} points={f.points} />
      ))}
    </svg>
  )
}

const SameIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 12a8 8 0 1 1-2.3-5.6" />
    <path d="M20 4v4h-4" />
  </svg>
)

const MirrorIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3v18" stroke-dasharray="2 3" />
    <path d="M9 7L4 17h5z" />
    <path d="M15 7l5 10h-5z" />
  </svg>
)
