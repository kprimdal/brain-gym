import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { EyeIcon, UndoIcon } from '../../ui/icons'
import { generateNonogram, type NonogramPuzzle } from './generator'
import * as M from './model'
import './nonogram.css'

function usePuzzle(level: number, seed: number, skip: boolean): NonogramPuzzle | null {
  const [puzzle, setPuzzle] = useState<NonogramPuzzle | null>(null)
  useEffect(() => {
    if (skip) return
    let done = false
    let worker: Worker | null = null
    const fallback = () => {
      setTimeout(() => !done && setPuzzle(generateNonogram(level, createRng(seed))), 30)
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<NonogramPuzzle>) => !done && setPuzzle(e.data)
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

export function Nonogram(props: GameProps) {
  const saved = M.isNonogramState(props.savedState) ? props.savedState : undefined
  const puzzle = usePuzzle(props.level, props.seed, !!saved)
  const initial = saved ?? (puzzle ? M.newState(puzzle) : null)
  if (!initial) {
    return (
      <div class="ng-generating" role="status">
        <span class="ng-spinner" aria-hidden="true" />
        Preparing puzzle…
      </div>
    )
  }
  return <Board {...props} initial={initial} />
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

const FillIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="2.5" y="2.5" width="13" height="13" rx="2.5" fill="currentColor" />
  </svg>
)
const CrossIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path d="M4 4l10 10M14 4L4 14" />
  </svg>
)
const ZoomIcon = ({ out }: { out: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20M7.5 10.5h6" />
    {!out && <path d="M10.5 7.5v6" />}
  </svg>
)

interface Drag {
  pointer: number
  start: number
  stroke: M.Stroke
  base: M.NonogramState
  last: number
}

function Board({ initial, paused, onSaveState, onFinish }: GameProps & { initial: M.NonogramState }) {
  const [s, setS] = useState(initial)
  const [focus, setFocus] = useState<number>(-1)
  const [dragLen, setDragLen] = useState(0)
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)
  const drag = useRef<Drag | null>(null)
  const [areaRef, area] = useSize<HTMLDivElement>()
  const cellsRef = useRef<HTMLDivElement>(null)

  const n = Math.max(s.rows, s.cols)
  const win = M.windowSize(n)
  const zoomed = win > 0 && s.zoom
  const vr = zoomed ? win : s.rows
  const vc = zoomed ? win : s.cols
  const r0 = zoomed ? s.view[0] : 0
  const c0 = zoomed ? s.view[1] : 0

  // Geometry: clue strips sized to the longest clue, cells as large as fit.
  const rowDepth = Math.max(1, ...s.rowClues.slice(r0, r0 + vr).map((c) => c.length))
  const colDepth = Math.max(1, ...s.colClues.slice(c0, c0 + vc).map((c) => c.length))
  const unit = vc <= 5 ? 22 : vc <= 8 ? 17 : vc <= 10 ? 15 : 13
  const minStrip = zoomed ? 64 : 0
  const rowW = Math.max(minStrip, rowDepth * unit + 8)
  const colH = Math.max(minStrip, colDepth * (unit + 1) + 6)
  const cell = Math.max(10, Math.floor(Math.min((area.w - rowW - 4) / vc, (area.h - colH - 4) / vr)))
  const clueFont = Math.max(10.5, Math.min(18, cell * 0.5, unit * 0.82))

  const latest = useRef(s)
  const commit = (next: M.NonogramState, save = true) => {
    if (finished.current) return
    next = { ...next, elapsedMs: Math.round(clock.now()) }
    latest.current = next
    setS(next)
    if (save) onSaveState?.(next)
    if (M.isSolved(next)) {
      finished.current = true
      const summary = next.mistakes
        ? `Picture finished with ${next.mistakes} mistake${next.mistakes === 1 ? '' : 's'} shown.`
        : next.showMistakes
          ? 'Picture finished, no mistakes shown.'
          : 'Picture finished without the checker.'
      setTimeout(() => onFinish({ completed: true, score: M.score(next, next.elapsedMs), mistakes: next.mistakes, summary }), 700)
    }
  }

  const cellAt = (x: number, y: number): number => {
    const el = cellsRef.current
    if (!el) return -1
    const rect = el.getBoundingClientRect()
    const c = Math.floor(((x - rect.left) / rect.width) * vc)
    const r = Math.floor(((y - rect.top) / rect.height) * vr)
    if (r < 0 || c < 0 || r >= vr || c >= vc) return -1
    return (r + r0) * s.cols + (c + c0)
  }

  const onDown = (e: PointerEvent) => {
    if (paused || finished.current || drag.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const i = cellAt(e.clientX, e.clientY)
    if (i < 0) return
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const stroke = M.strokeFor(s, i)
    drag.current = { pointer: e.pointerId, start: i, stroke, base: s, last: i }
    setFocus(i)
    setDragLen(1)
    commit(M.applyStroke(s, stroke, [i]), false)
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    const rect = cellsRef.current!.getBoundingClientRect()
    // Clamp to the board so a stroke that overshoots still reaches the edge.
    const x = Math.min(rect.right - 1, Math.max(rect.left + 1, e.clientX))
    const y = Math.min(rect.bottom - 1, Math.max(rect.top + 1, e.clientY))
    const i = cellAt(x, y)
    if (i < 0 || i === d.last) return
    d.last = i
    const cells = M.strokeCells(s.cols, d.start, i)
    setFocus(cells[cells.length - 1])
    setDragLen(cells.length)
    commit(M.applyStroke(d.base, d.stroke, cells), false)
  }
  const onUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    drag.current = null
    setDragLen(0)
    if (!finished.current) onSaveState?.({ ...latest.current, elapsedMs: Math.round(clock.now()) })
  }

  // Pausing mid-stroke ends the stroke.
  useEffect(() => {
    if (paused && drag.current) {
      drag.current = null
      setDragLen(0)
    }
  }, [paused])

  const moveView = (e: PointerEvent) => {
    if (!zoomed || paused) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const fx = (e.clientX - rect.left) / rect.width
    const fy = (e.clientY - rect.top) / rect.height
    const next = M.setView(s, Math.round(fy * s.rows - win / 2), Math.round(fx * s.cols - win / 2))
    if (next !== s) commit(next)
  }

  const doneRows = useMemo(() => s.rowClues.map((_, k) => M.lineDone(s, 'row', k)), [s.cells])
  const doneCols = useMemo(() => s.colClues.map((_, k) => M.lineDone(s, 'col', k)), [s.cells])
  const fr = focus >= 0 ? Math.floor(focus / s.cols) : -1
  const fc = focus >= 0 ? focus % s.cols : -1

  const visibleRows = Array.from({ length: vr }, (_, k) => r0 + k)
  const visibleCols = Array.from({ length: vc }, (_, k) => c0 + k)
  const mini = Math.max(0, Math.min(rowW, colH) - 10)
  const filledCount = s.cells.filter((v) => v === M.FILLED).length

  const status = dragLen > 1
    ? `${dragLen} cells`
    : zoomed
      ? `Rows ${r0 + 1}–${r0 + vr} · columns ${c0 + 1}–${c0 + vc}`
      : `${filledCount} filled · ${s.mode === 'fill' ? 'filling' : 'crossing out'}`

  return (
    <div class="ng">
      <p class="ng-status" aria-live="polite">
        {status}
      </p>
      <div class="ng-area" ref={areaRef}>
        {area.w > 0 && (
          <div
            class="ng-board"
            style={{
              gridTemplateColumns: `${rowW}px ${cell * vc}px`,
              gridTemplateRows: `${colH}px ${cell * vr}px`,
              '--ng-cell': `${cell}px`,
              '--ng-clue': `${clueFont}px`,
            }}
          >
            <div class={zoomed ? 'ng-corner is-map' : 'ng-corner'} onPointerDown={zoomed ? (e) => (e.preventDefault(), moveView(e)) : undefined} onPointerMove={zoomed ? (e) => e.buttons && moveView(e) : undefined} aria-hidden="true">
              {mini > 16 && (
                <svg class="ng-mini" width={mini} height={mini} viewBox={`0 0 ${s.cols} ${s.rows}`} preserveAspectRatio="xMidYMid meet">
                  <rect class="ng-mini-bg" x="0" y="0" width={s.cols} height={s.rows} />
                  {s.cells.map((v, i) => (v === M.FILLED ? <rect key={i} class="ng-mini-on" x={i % s.cols} y={Math.floor(i / s.cols)} width="1.02" height="1.02" /> : null))}
                  {zoomed && <rect class="ng-mini-view" x={c0 + 0.15} y={r0 + 0.15} width={win - 0.3} height={win - 0.3} />}
                </svg>
              )}
            </div>
            <div class="ng-cols" style={{ gridTemplateColumns: `repeat(${vc}, 1fr)` }}>
              {visibleCols.map((c) => (
                <div key={c} class={['ng-clue-col', doneCols[c] ? 'is-done' : '', c === fc ? 'is-focus' : '', (c + 1) % 5 === 0 && c !== s.cols - 1 ? 'g5' : ''].filter(Boolean).join(' ')}>
                  {(s.colClues[c].length ? s.colClues[c] : [0]).map((v, k) => (
                    <span key={k}>{v}</span>
                  ))}
                </div>
              ))}
            </div>
            <div class="ng-rows" style={{ gridTemplateRows: `repeat(${vr}, 1fr)` }}>
              {visibleRows.map((r) => (
                <div key={r} class={['ng-clue-row', doneRows[r] ? 'is-done' : '', r === fr ? 'is-focus' : '', (r + 1) % 5 === 0 && r !== s.rows - 1 ? 'g5' : ''].filter(Boolean).join(' ')}>
                  {(s.rowClues[r].length ? s.rowClues[r] : [0]).map((v, k) => (
                    <span key={k}>{v}</span>
                  ))}
                </div>
              ))}
            </div>
            <div
              class="ng-cells"
              ref={cellsRef}
              role="grid"
              aria-label="Picture grid"
              style={{ gridTemplateColumns: `repeat(${vc}, 1fr)`, gridTemplateRows: `repeat(${vr}, 1fr)` }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              {visibleRows.flatMap((r) =>
                visibleCols.map((c) => {
                  const i = r * s.cols + c
                  const v = s.cells[i]
                  const cls = [
                    'ng-cell',
                    v === M.FILLED ? 'is-on' : v === M.EMPTY ? 'is-x' : '',
                    r === fr || c === fc ? 'is-line' : '',
                    s.showMistakes && M.isWrong(s, i) ? 'is-wrong' : '',
                    (c + 1) % 5 === 0 && c !== s.cols - 1 ? 'g5r' : '',
                    (r + 1) % 5 === 0 && r !== s.rows - 1 ? 'g5b' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  return <div key={i} class={cls} role="gridcell" data-cell={i} aria-label={`Row ${r + 1}, column ${c + 1}, ${v === M.FILLED ? 'filled' : v === M.EMPTY ? 'crossed' : 'blank'}`} />
                }),
              )}
            </div>
          </div>
        )}
      </div>
      <div class="ng-modes" role="radiogroup" aria-label="Tap mode">
        <Button size="md" class="ng-mode" active={s.mode === 'fill'} onClick={() => commit(M.setMode(s, 'fill'))} data-testid="ng-fill">
          <FillIcon /> Fill
        </Button>
        <Button size="md" class="ng-mode" active={s.mode === 'cross'} onClick={() => commit(M.setMode(s, 'cross'))} data-testid="ng-cross">
          <CrossIcon /> Cross
        </Button>
      </div>
      <div class={win ? 'ng-tools has-zoom' : 'ng-tools'}>
        <Button size="sm" variant="ghost" onClick={() => commit(M.undo(s))} disabled={s.history.length === 0}>
          <UndoIcon size={20} /> Undo
        </Button>
        <Button size="sm" variant="ghost" active={s.showMistakes} onClick={() => commit(M.toggleMistakes(s))}>
          <EyeIcon size={20} /> Check
        </Button>
        {win > 0 && (
          <Button size="sm" variant="ghost" active={s.zoom} onClick={() => commit({ ...s, zoom: !s.zoom })} data-testid="ng-zoom">
            <ZoomIcon out={s.zoom} /> Zoom
          </Button>
        )}
      </div>
    </div>
  )
}
