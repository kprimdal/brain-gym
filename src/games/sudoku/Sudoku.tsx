import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { SquareGrid } from '../../ui/Grid'
import { EraseIcon, EyeIcon, PencilIcon, UndoIcon } from '../../ui/icons'
import { NumberPad, type PadKey } from '../../ui/NumberPad'
import { BOX_OF, COL_OF, ROW_OF } from './engine'
import { generateSudoku, type SudokuPuzzle } from './generator'
import * as M from './model'
import './sudoku.css'

function usePuzzle(level: number, seed: number, saved: M.SudokuState | undefined): SudokuPuzzle | null {
  const [puzzle, setPuzzle] = useState<SudokuPuzzle | null>(null)
  useEffect(() => {
    if (saved) return
    let done = false
    let worker: Worker | null = null
    const fallback = () => {
      // No worker support: generate on the main thread after a paint.
      setTimeout(() => !done && setPuzzle(generateSudoku(level, createRng(seed))), 30)
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<SudokuPuzzle>) => !done && setPuzzle(e.data)
      worker.onerror = (e) => {
        e.preventDefault()
        fallback()
      }
      worker.postMessage({ level, seed })
    } catch {
      fallback()
    }
    return () => {
      done = true
      worker?.terminate()
    }
  }, [level, seed])
  return puzzle
}

function isSavedState(x: unknown): x is M.SudokuState {
  return !!x && typeof x === 'object' && (x as M.SudokuState).v === 1 && typeof (x as M.SudokuState).givens === 'string'
}

export function Sudoku(props: GameProps) {
  const saved = isSavedState(props.savedState) ? props.savedState : undefined
  const puzzle = usePuzzle(props.level, props.seed, saved)
  const initial = saved ?? (puzzle ? M.newState(puzzle) : null)
  if (!initial) {
    return (
      <div class="sd-generating" role="status">
        <span class="sd-spinner" aria-hidden="true" />
        Preparing puzzle…
      </div>
    )
  }
  return <Board {...props} initial={initial} />
}

function Board({ initial, paused, onSaveState, onFinish }: GameProps & { initial: M.SudokuState }) {
  const [s, setS] = useState(initial)
  const [sel, setSel] = useState<number>(() => Math.max(0, initial.values.findIndex((v) => v === 0)))
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)

  const apply = (next: M.SudokuState) => {
    if (next === s || finished.current) return
    next = { ...next, elapsedMs: Math.round(clock.now()) }
    setS(next)
    onSaveState?.(next)
    if (M.isSolved(next)) {
      finished.current = true
      const summary = next.showMistakes || next.mistakes
        ? `Solved with ${next.mistakes} mistake${next.mistakes === 1 ? '' : 's'} shown.`
        : 'Solved without the checker.'
      setTimeout(() => onFinish({ completed: true, score: M.score(next, next.elapsedMs), mistakes: next.mistakes, summary }), 450)
    }
  }

  const press = (key: string) => {
    if (paused) return
    if (key === 'erase') return apply(M.erase(s, sel))
    const d = Number(key)
    if (d >= 1 && d <= 9) apply(M.input(s, sel, d))
  }

  // Keyboard support for laptops.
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
        const r = ROW_OF[sel]
        const c = COL_OF[sel]
        const nr = k === 'ArrowUp' ? (r + 8) % 9 : k === 'ArrowDown' ? (r + 1) % 9 : r
        const nc = k === 'ArrowLeft' ? (c + 8) % 9 : k === 'ArrowRight' ? (c + 1) % 9 : c
        setSel(nr * 9 + nc)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const left = useMemo(() => M.remaining(s), [s.values])
  const selValue = s.values[sel]
  const full = M.isFull(s) && !M.isSolved(s)

  const keys: PadKey[] = [
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({
      key: String(d),
      badge: left[d],
      disabled: !s.notesMode && left[d] === 0 && selValue !== d,
    })),
    { key: 'erase', label: <EraseIcon />, tone: 'muted' as const, ariaLabel: 'Erase' },
  ]

  return (
    <div class={s.notesMode ? 'sd is-notes' : 'sd'}>
      <p class={full ? 'sd-status is-warn' : 'sd-status'} aria-live="polite">
        {full ? 'Every cell is filled, but something does not fit.' : s.notesMode ? 'Notes on: digits go in as pencil marks.' : ' '}
      </p>
      <SquareGrid
        size={9}
        class="sd-grid"
        label="Sudoku grid"
        renderCell={(i) => {
          const v = s.values[i]
          const given = M.isGiven(s, i)
          const peer = ROW_OF[i] === ROW_OF[sel] || COL_OF[i] === COL_OF[sel] || BOX_OF[i] === BOX_OF[sel]
          const same = selValue !== 0 && v === selValue
          const wrong = s.showMistakes && M.isWrong(s, i)
          const cls = [
            'sd-cell',
            given ? 'is-given' : v ? 'is-entry' : '',
            i === sel ? 'is-sel' : peer ? 'is-peer' : '',
            same ? 'is-same' : '',
            wrong ? 'is-wrong' : '',
            COL_OF[i] % 3 === 2 && COL_OF[i] !== 8 ? 'br' : '',
            ROW_OF[i] % 3 === 2 && ROW_OF[i] !== 8 ? 'bb' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              class={cls}
              data-cell={i}
              aria-label={`Row ${ROW_OF[i] + 1}, column ${COL_OF[i] + 1}${v ? `, ${v}` : ', empty'}`}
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
                <span class="sd-notes">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <span key={d} class={selValue === d ? 'is-hl' : ''}>
                      {s.notes[i] & (1 << (d - 1)) ? d : ''}
                    </span>
                  ))}
                </span>
              ) : null}
            </button>
          )
        }}
      />
      <div class="sd-tools">
        <Button size="sm" variant="ghost" onClick={() => apply(M.undo(s))} disabled={s.history.length === 0}>
          <UndoIcon size={20} /> Undo
        </Button>
        <Button size="sm" variant="ghost" active={s.notesMode} onClick={() => apply(M.toggleNotes(s))} data-testid="notes">
          <PencilIcon size={20} /> Notes
        </Button>
        <Button size="sm" variant="ghost" active={s.showMistakes} onClick={() => apply(M.toggleMistakes(s))}>
          <EyeIcon size={20} /> Check
        </Button>
      </div>
      <NumberPad keys={keys} columns={5} onPress={press} class="sd-pad" disabled={paused} />
    </div>
  )
}
