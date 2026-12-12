import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { SquareGrid } from '../../ui/Grid'
import { EraseIcon, EyeIcon, PencilIcon, UndoIcon } from '../../ui/icons'
import { NumberPad, type PadKey } from '../../ui/NumberPad'
import { generateKakuro, runsOf, type KakuroPuzzle } from './generator'
import * as M from './model'
import './kakuro.css'

function usePuzzle(level: number, seed: number, skip: boolean): KakuroPuzzle | null {
  const [puzzle, setPuzzle] = useState<KakuroPuzzle | null>(null)
  useEffect(() => {
    if (skip) return
    let done = false
    let worker: Worker | null = null
    const fallback = () => {
      setTimeout(() => !done && setPuzzle(generateKakuro(level, createRng(seed))), 30)
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<KakuroPuzzle>) => !done && setPuzzle(e.data)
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

export function Kakuro(props: GameProps) {
  const saved = M.isKakuroState(props.savedState) ? props.savedState : undefined
  const puzzle = usePuzzle(props.level, props.seed, !!saved)
  const initial = saved ?? (puzzle ? M.newState(puzzle) : null)
  if (!initial) {
    return (
      <div class="kk-generating" role="status">
        <span class="kk-spinner" aria-hidden="true" />
        Preparing puzzle…
      </div>
    )
  }
  return <Board {...props} initial={initial} />
}

function Board({ initial, paused, onSaveState, onFinish }: GameProps & { initial: M.KakuroState }) {
  const [s, setS] = useState(initial)
  const N = s.size
  const [sel, setSel] = useState<number>(() => Math.max(0, initial.solution.findIndex((d, i) => d > 0 && initial.values[i] === 0)))
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)

  const { peers, runOf } = useMemo(() => {
    const runs = runsOf(s)
    const runOf: { across?: (typeof runs)[number]; down?: (typeof runs)[number] }[] = s.solution.map(() => ({}))
    for (const r of runs) for (const i of r.cells) runOf[i][r.dir] = r
    return { peers: M.peersOf(s), runOf }
  }, [s.solution, N])

  const apply = (next: M.KakuroState) => {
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
    if (d >= 1 && d <= 9) apply(M.input(s, sel, d, peers))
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
        const step = k === 'ArrowUp' ? -s.size : k === 'ArrowDown' ? s.size : k === 'ArrowLeft' ? -1 : 1
        let i = sel + step
        while (i >= 0 && i < s.solution.length && !M.isWhite(s, i)) i += step
        if (i >= 0 && i < s.solution.length) setSel(i)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const clash = useMemo(() => M.clashes(s, peers), [s.values, peers])
  const selValue = s.values[sel]
  const full = M.isFull(s) && !M.isSolved(s)
  const across = runOf[sel]?.across
  const down = runOf[sel]?.down
  const runText = (r: typeof across, name: string) => {
    if (!r) return ''
    const placed = r.cells.reduce((t, i) => t + s.values[i], 0)
    const rest = r.sum - placed
    return `${name} ${r.sum} in ${r.cells.length}${placed && rest > 0 ? ` (${rest} left)` : rest < 0 ? ` (${-rest} over)` : ''}`
  }
  const status = full
    ? 'Every cell is filled, but something does not add up.'
    : [runText(across, 'Across'), runText(down, 'Down')].filter(Boolean).join(' · ') + (s.notesMode ? ' · notes on' : '')

  const keys: PadKey[] = [
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ key: String(d) })),
    { key: 'erase', label: <EraseIcon />, tone: 'muted' as const, ariaLabel: 'Erase' },
  ]

  return (
    <div class={s.notesMode ? 'kk is-notes' : 'kk'}>
      <p class={full ? 'kk-status is-warn' : 'kk-status'} aria-live="polite">
        {status || ' '}
      </p>
      <SquareGrid
        size={N}
        class="kk-grid"
        style={{ '--n': N }}
        label="Cross sums grid"
        renderCell={(i) => {
          if (!M.isWhite(s, i)) {
            const [dn, ac] = s.clues[i]
            const hot = (across && across.clue === i ? 1 : 0) | (down && down.clue === i ? 2 : 0)
            return (
              <div key={i} class={dn || ac ? 'kk-block kk-clue' : 'kk-block'} role="gridcell" aria-label={dn || ac ? `Clue${ac ? `, across ${ac}` : ''}${dn ? `, down ${dn}` : ''}` : undefined}>
                {ac ? <span class={hot & 1 ? 'kk-ac is-hot' : 'kk-ac'}>{ac}</span> : null}
                {dn ? <span class={hot & 2 ? 'kk-dn is-hot' : 'kk-dn'}>{dn}</span> : null}
              </div>
            )
          }
          const v = s.values[i]
          const inRun = (across && across.cells.includes(i)) || (down && down.cells.includes(i))
          const wrong = s.showMistakes && M.isWrong(s, i)
          const cls = [
            'kk-cell',
            i === sel ? 'is-sel' : inRun ? 'is-peer' : '',
            selValue && v === selValue && i !== sel ? 'is-same' : '',
            clash.has(i) ? 'is-clash' : '',
            wrong ? 'is-wrong' : '',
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
              aria-label={`Row ${Math.floor(i / N)}, column ${i % N}${v ? `, ${v}` : ', empty'}`}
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
                <span class="kk-notes">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <span key={d}>{s.notes[i] & (1 << (d - 1)) ? d : ''}</span>
                  ))}
                </span>
              ) : null}
            </button>
          )
        }}
      />
      <div class="kk-tools">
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
      <NumberPad keys={keys} columns={5} onPress={press} class="kk-pad" disabled={paused} />
    </div>
  )
}
