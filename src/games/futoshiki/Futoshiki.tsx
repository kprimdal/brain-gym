import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { EraseIcon, PencilIcon, UndoIcon } from '../../ui/icons'
import { NumberPad, type PadKey } from '../../ui/NumberPad'
import { generateFutoshiki } from './generator'
import * as M from './model'
import './futoshiki.css'

/** A chevron in a gap between two cells; `dir` is the side of the smaller digit. */
function Sign({ dir, bad }: { dir: 'left' | 'right' | 'up' | 'down'; bad: boolean }) {
  const rot = { left: 0, up: 90, right: 180, down: 270 }[dir]
  return (
    <svg class={bad ? 'fs-sign is-bad' : 'fs-sign'} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M13 4.5L7 10l6 5.5" transform={`rotate(${rot} 10 10)`} />
    </svg>
  )
}

export function Futoshiki({ level, seed, paused, onFinish }: GameProps) {
  // Generation takes a few milliseconds even at 7x7, so no worker.
  const initial = useMemo(() => M.newState(generateFutoshiki(level, createRng(seed))), [level, seed])
  const [s, setS] = useState(initial)
  const n = s.n
  const [sel, setSel] = useState(() => Math.max(0, initial.values.findIndex((v) => v === 0)))
  const clock = useActiveClock(paused, 1000)
  const finished = useRef(false)

  const apply = (next: M.FutoshikiState) => {
    if (next === s || finished.current) return
    setS(next)
    if (M.isSolved(next)) {
      finished.current = true
      const ms = clock.now()
      const summary = next.mistakes ? `Solved; ${next.mistakes} digit${next.mistakes === 1 ? '' : 's'} broke a rule on the way.` : 'Solved without breaking a rule.'
      setTimeout(() => onFinish({ completed: true, score: M.score(next.level, ms, next.mistakes), mistakes: next.mistakes, summary }), 450)
    }
  }

  const press = (key: string) => {
    if (paused) return
    if (key === 'erase') return apply(M.erase(s, sel))
    const d = Number(key)
    if (d >= 1 && d <= n) apply(M.input(s, sel, d))
  }

  const live = useRef({ s, sel, paused, press, apply })
  live.current = { s, sel, paused, press, apply }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { s, sel, paused, press, apply } = live.current
      if (paused || e.altKey || e.metaKey) return
      if (e.ctrlKey && e.key.toLowerCase() === 'z') return void (e.preventDefault(), apply(M.undo(s)))
      if (e.ctrlKey) return
      const k = e.key
      if (/^[1-9]$/.test(k)) press(k)
      else if (k === 'Backspace' || k === 'Delete' || k === '0') press('erase')
      else if (k === 'n' || k === 'N') apply(M.toggleNotes(s))
      else if (k === 'u' || k === 'z') apply(M.undo(s))
      else if (k.startsWith('Arrow')) {
        e.preventDefault()
        const N = s.n
        const r = Math.floor(sel / N)
        const c = sel % N
        const nr = k === 'ArrowUp' ? (r + N - 1) % N : k === 'ArrowDown' ? (r + 1) % N : r
        const nc = k === 'ArrowLeft' ? (c + N - 1) % N : k === 'ArrowRight' ? (c + 1) % N : c
        setSel(nr * N + nc)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const bad = useMemo(() => M.conflicts(s), [s.values])
  const signAt = useMemo(() => {
    const map = new Map<string, number>()
    s.signs.forEach(([a, b], k) => map.set(`${Math.min(a, b)}-${Math.max(a, b)}`, k))
    return map
  }, [s.signs])
  const full = M.isFull(s) && !M.isSolved(s)
  const selValue = s.values[sel]
  const sr = Math.floor(sel / n)
  const sc = sel % n

  // Board: n cells per side with sign gaps between them.
  const tracks = Array.from({ length: 2 * n - 1 }, (_, k) => (k % 2 === 0 ? '1fr' : '0.42fr')).join(' ')
  const items = []
  for (let gr = 0; gr < 2 * n - 1; gr++) {
    for (let gc = 0; gc < 2 * n - 1; gc++) {
      const key = `${gr}-${gc}`
      if (gr % 2 === 0 && gc % 2 === 0) {
        const i = (gr / 2) * n + gc / 2
        const v = s.values[i]
        const r = gr / 2
        const c = gc / 2
        const cls = [
          'fs-cell',
          M.isGiven(s, i) ? 'is-given' : v ? 'is-entry' : '',
          i === sel ? 'is-sel' : r === sr || c === sc ? 'is-peer' : '',
          selValue && v === selValue && i !== sel ? 'is-same' : '',
          bad.cells.has(i) && !M.isGiven(s, i) ? 'is-bad' : '',
        ]
          .filter(Boolean)
          .join(' ')
        items.push(
          <button
            key={key}
            type="button"
            role="gridcell"
            class={cls}
            data-cell={i}
            aria-label={`Row ${r + 1}, column ${c + 1}${v ? `, ${v}` : ', empty'}`}
            aria-selected={i === sel}
            onPointerDown={(e) => {
              e.preventDefault()
              if (!paused) setSel(i)
            }}
            onClick={(e) => e.detail === 0 && setSel(i)}
          >
            {v ? (
              v
            ) : s.notes[i] ? (
              <span class="fs-notes" style={{ gridTemplateColumns: `repeat(${n <= 4 ? 2 : n <= 6 ? 3 : 4}, 1fr)` }}>
                {Array.from({ length: n }, (_, d) => (
                  <span key={d}>{s.notes[i] & (1 << d) ? d + 1 : ''}</span>
                ))}
              </span>
            ) : null}
          </button>,
        )
      } else if (gr % 2 === 0 && gc % 2 === 1) {
        // Between (r, c) and (r, c + 1).
        const a = (gr / 2) * n + (gc - 1) / 2
        const k = signAt.get(`${a}-${a + 1}`)
        items.push(
          <div key={key} class="fs-gap">
            {k !== undefined && <Sign dir={s.signs[k][0] === a ? 'left' : 'right'} bad={bad.signs.has(k)} />}
          </div>,
        )
      } else if (gr % 2 === 1 && gc % 2 === 0) {
        const a = ((gr - 1) / 2) * n + gc / 2
        const k = signAt.get(`${a}-${a + n}`)
        items.push(
          <div key={key} class="fs-gap">
            {k !== undefined && <Sign dir={s.signs[k][0] === a ? 'up' : 'down'} bad={bad.signs.has(k)} />}
          </div>,
        )
      } else {
        items.push(<div key={key} class="fs-gap" />)
      }
    }
  }

  const keys: PadKey[] = [
    ...Array.from({ length: n }, (_, d) => ({ key: String(d + 1) })),
    { key: 'erase', label: <EraseIcon />, tone: 'muted' as const, ariaLabel: 'Erase' },
  ]

  return (
    <div class={s.notesMode ? 'fs is-notes' : 'fs'} style={{ '--n': n }}>
      <p class={full ? 'fs-status is-warn' : 'fs-status'} aria-live="polite">
        {full ? 'Every cell is filled, but something does not fit.' : s.notesMode ? 'Notes on: digits go in as pencil marks.' : `1 to ${n} once in every row and column.`}
      </p>
      <div class="fs-fit">
        <div class="fs-board" role="grid" aria-label="Inequality grid" style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}>
          {items}
        </div>
      </div>
      <div class="fs-tools">
        <Button size="sm" variant="ghost" onClick={() => apply(M.undo(s))} disabled={s.history.length === 0}>
          <UndoIcon size={20} /> Undo
        </Button>
        <Button size="sm" variant="ghost" active={s.notesMode} onClick={() => apply(M.toggleNotes(s))} data-testid="notes">
          <PencilIcon size={20} /> Notes
        </Button>
      </div>
      <NumberPad keys={keys} columns={n + 1 <= 7 ? n + 1 : 4} onPress={press} class="fs-pad" disabled={paused} />
    </div>
  )
}
