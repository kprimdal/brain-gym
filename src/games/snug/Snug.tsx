import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { EraseIcon, UndoIcon } from '../../ui/icons'
import { extent, generateSnug, type XY } from './generator'
import * as M from './model'
import './snug.css'

export function Snug(props: GameProps) {
  const initial = useMemo(() => {
    if (M.isSnugState(props.savedState)) return props.savedState
    return M.newState(generateSnug(props.level, createRng(props.seed)))
  }, [])
  return <Board {...props} initial={initial} />
}

/** Piece colours, from the theme's own tokens. */
const HUES = ['--cat-spatial', '--cat-logic', '--cat-numbers', '--cat-memory', '--cat-words', '--accent']
const MIX = [72, 44, 92]
function pieceFill(i: number): string {
  const hue = HUES[i % HUES.length]
  const mix = MIX[Math.floor(i / HUES.length) % MIX.length]
  return `color-mix(in srgb, var(${hue}) ${mix}%, var(--surface))`
}

/** Outline of a set of unit cells, as one path of their outer sides. */
function outline(cells: readonly XY[], ox = 0, oy = 0): string {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`))
  let d = ''
  for (const [cx, cy] of cells) {
    const x = cx + ox
    const y = cy + oy
    if (!has.has(`${cx},${cy - 1}`)) d += `M${x} ${y}h1`
    if (!has.has(`${cx},${cy + 1}`)) d += `M${x} ${y + 1}h1`
    if (!has.has(`${cx - 1},${cy}`)) d += `M${x} ${y}v1`
    if (!has.has(`${cx + 1},${cy}`)) d += `M${x + 1} ${y}v1`
  }
  return d
}

export function PieceShape({ cells, i, ox = 0, oy = 0, cls = '' }: { cells: XY[]; i: number; ox?: number; oy?: number; cls?: string }) {
  return (
    <g class={`sn-piece ${cls}`} data-piece={i}>
      {cells.map(([x, y]) => (
        <rect key={`${x},${y}`} x={x + ox} y={y + oy} width={1} height={1} style={{ fill: pieceFill(i) }} />
      ))}
      <path class="sn-outline" d={outline(cells, ox, oy)} />
    </g>
  )
}

interface Gesture {
  id: number
  piece: number
  from: 'tray' | 'board'
  x0: number
  y0: number
  /** Grab point inside the piece, in cells. */
  fx: number
  fy: number
  pivot: number
  touch: boolean
  dragging: boolean
  long: boolean
  timer: ReturnType<typeof setTimeout> | null
}

interface Drag {
  piece: number
  left: number
  top: number
  cell: number
  anchor: XY
  over: boolean
  valid: boolean
}

const LONG_MS = 450
const SLOP = 8

function Board({ initial, paused, level, onSaveState, onFinish }: GameProps & { initial: M.SnugState }) {
  const [s, setS] = useState(initial)
  const [sel, setSel] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)
  const boardRef = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const live = useRef(s)
  live.current = s

  const n = s.puzzle.size
  const count = s.puzzle.pieces.length
  const maxExt = useMemo(() => M.maxExtent(s), [s.puzzle])
  const rows = count <= 6 ? 1 : count <= 12 ? 2 : 3
  const cols = Math.ceil(count / rows)

  const commit = (next: M.SnugState) => {
    if (finished.current || next === live.current) return
    next = { ...next, elapsedMs: Math.round(clock.now()) }
    live.current = next
    setS(next)
    onSaveState?.(next)
    if (M.isSolved(next)) {
      finished.current = true
      setSel(null)
      const secs = Math.round(next.elapsedMs / 1000)
      const summary = `Filled in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}. Target for this level: ${M.TARGET_MIN[level]} min.`
      setTimeout(() => onFinish({ completed: true, score: M.snugScore(level, next.elapsedMs), summary }), 550)
    }
  }

  const reorient = (i: number, kind: 'turn' | 'flip', pivot = 0) => {
    const r = M.reorient(live.current, i, kind, pivot)
    if (r.blocked) setNote(`No room to ${kind} it here. Drag it out first.`)
    else {
      setNote(null)
      commit(r.state)
    }
  }

  const endGesture = () => {
    const g = gesture.current
    if (g?.timer) clearTimeout(g.timer)
    gesture.current = null
    setDrag(null)
    window.removeEventListener('pointermove', stable.move)
    window.removeEventListener('pointerup', stable.up)
    window.removeEventListener('pointercancel', stable.cancel)
  }

  const dragAt = (g: Gesture, x: number, y: number): Drag | null => {
    const board = boardRef.current
    if (!board) return null
    const r = board.getBoundingClientRect()
    const cell = r.width / n
    const st = live.current
    const { w, h } = extent(M.shapeOf(st, g.piece))
    // On touch, lift the piece clear above the finger so it is never hidden.
    const lift = g.touch ? (h - g.fy) * cell + 18 : 0
    const left = x - g.fx * cell
    const top = y - g.fy * cell - lift
    const anchor: XY = [Math.round((left - r.left) / cell), Math.round((top - r.top) / cell)]
    const cx = left + (w * cell) / 2
    const cy = top + (h * cell) / 2
    const over = cx > r.left - cell / 2 && cx < r.right + cell / 2 && cy > r.top - cell / 2 && cy < r.bottom + cell / 2
    const valid = over && M.fits(st, g.piece, st.place[g.piece].o, anchor)
    return { piece: g.piece, left, top, cell, anchor, over, valid }
  }

  function onMove(e: PointerEvent) {
    const g = gesture.current
    if (!g || e.pointerId !== g.id) return
    if (!g.dragging) {
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < SLOP || g.long) return
      g.dragging = true
      if (g.timer) clearTimeout(g.timer)
    }
    e.preventDefault()
    setDrag(dragAt(g, e.clientX, e.clientY))
  }

  function onUp(e: PointerEvent) {
    const g = gesture.current
    if (!g || e.pointerId !== g.id) return
    if (g.dragging) {
      const d = dragAt(g, e.clientX, e.clientY)
      const st = live.current
      if (d?.valid) {
        setNote(null)
        commit(M.placeAt(st, g.piece, d.anchor))
      } else if (d && !d.over) {
        if (g.from === 'board') commit(M.toTray(st, g.piece))
      } else if (d) setNote('That does not fit there.')
    } else if (!g.long) {
      reorient(g.piece, 'turn', g.pivot)
    }
    endGesture()
  }

  function onCancel(e: PointerEvent) {
    if (gesture.current && e.pointerId === gesture.current.id) endGesture()
  }

  // Window listeners must be the same functions on add and remove; these forward to the latest render.
  const impl = useRef({ onMove, onUp, onCancel })
  impl.current = { onMove, onUp, onCancel }
  const stable = useMemo(
    () => ({
      move: (e: PointerEvent) => impl.current.onMove(e),
      up: (e: PointerEvent) => impl.current.onUp(e),
      cancel: (e: PointerEvent) => impl.current.onCancel(e),
    }),
    [],
  )

  const begin = (e: PointerEvent, piece: number, from: Gesture['from'], fx: number, fy: number, pivot: number) => {
    if (paused || finished.current || gesture.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()
    setSel(piece)
    const g: Gesture = {
      id: e.pointerId,
      piece,
      from,
      x0: e.clientX,
      y0: e.clientY,
      fx,
      fy,
      pivot,
      touch: e.pointerType !== 'mouse',
      dragging: false,
      long: false,
      timer: null,
    }
    g.timer = setTimeout(() => {
      if (gesture.current !== g || g.dragging) return
      g.long = true
      reorient(piece, 'flip', pivot)
    }, LONG_MS)
    gesture.current = g
    window.addEventListener('pointermove', stable.move, { passive: false })
    window.addEventListener('pointerup', stable.up)
    window.addEventListener('pointercancel', stable.cancel)
  }

  const pivotAt = (cells: XY[], x: number, y: number) => {
    const k = cells.findIndex(([cx, cy]) => cx === Math.floor(x) && cy === Math.floor(y))
    return k < 0 ? 0 : k
  }

  const onTrayDown = (e: PointerEvent, i: number) => {
    const svg = (e.currentTarget as HTMLElement).querySelector('svg')
    if (!svg) return
    const r = svg.getBoundingClientRect()
    const cells = M.shapeOf(live.current, i)
    const { w, h } = extent(cells)
    const fx = Math.max(0, Math.min(w, ((e.clientX - r.left) / r.width) * w))
    const fy = Math.max(0, Math.min(h, ((e.clientY - r.top) / r.height) * h))
    begin(e, i, 'tray', fx, fy, pivotAt(cells, fx, fy))
  }

  const onBoardDown = (e: PointerEvent) => {
    const board = boardRef.current
    if (!board) return
    const r = board.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * n
    const y = ((e.clientY - r.top) / r.height) * n
    const st = live.current
    const i = M.occupancy(st)[Math.floor(y) * n + Math.floor(x)]
    if (i === undefined || i < 0) return
    const at = st.place[i].at!
    const fx = x - at[0]
    const fy = y - at[1]
    begin(e, i, 'board', fx, fy, pivotAt(M.shapeOf(st, i), fx, fy))
  }

  // Pausing drops whatever is in the hand.
  useEffect(() => {
    if (paused && gesture.current) endGesture()
  }, [paused])
  useEffect(() => endGesture, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || e.altKey || e.metaKey) return
      const k = e.key.toLowerCase()
      if ((e.ctrlKey && k === 'z') || (!e.ctrlKey && k === 'u')) {
        e.preventDefault()
        commit(M.undo(live.current))
      } else if (sel !== null && k === 'r') reorient(sel, 'turn')
      else if (sel !== null && k === 'f') reorient(sel, 'flip')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, sel])

  const placed = s.place.filter((p) => p.at).length
  const status =
    note ??
    (placed === 0 ? 'Drag onto the board. Tap turns, hold flips.' : `${placed} of ${count} pieces placed.`)
  const lifted = drag?.piece ?? -1

  const holes = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) holes.push(<rect key={`${x},${y}`} class="sn-hole" x={x + 0.04} y={y + 0.04} width={0.92} height={0.92} rx={0.12} />)

  const ghost =
    drag && drag.over
      ? M.shapeOf(s, drag.piece)
          .map(([x, y]) => [x + drag.anchor[0], y + drag.anchor[1]] as XY)
          .filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n)
      : []

  return (
    <div class="sn">
      <p class="sn-status" aria-live="polite">
        {status}
      </p>
      <div class="sn-fit">
        <svg
          ref={boardRef}
          class="sn-board"
          viewBox={`0 0 ${n} ${n}`}
          role="img"
          aria-label={`Board, ${n} by ${n}`}
          data-testid="sn-board"
          onPointerDown={onBoardDown}
        >
          <rect class="sn-bed" x={0} y={0} width={n} height={n} rx={0.2} />
          {holes}
          {s.place.map((p, i) =>
            p.at ? (
              <PieceShape
                key={i}
                i={i}
                cells={M.shapeOf(s, i)}
                ox={p.at[0]}
                oy={p.at[1]}
                cls={[i === lifted ? 'is-lifted' : '', i === sel ? 'is-sel' : ''].join(' ')}
              />
            ) : null,
          )}
          {ghost.length > 0 && (
            <g class={drag!.valid ? 'sn-ghost is-ok' : 'sn-ghost is-bad'}>
              {ghost.map(([x, y]) => (
                <rect key={`${x},${y}`} x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} rx={0.12} />
              ))}
            </g>
          )}
        </svg>
      </div>
      <div class="sn-tools">
        <Button size="sm" variant="ghost" onClick={() => commit(M.undo(s))} disabled={!s.history.length}>
          <UndoIcon size={20} /> Undo
        </Button>
        <Button size="sm" variant="ghost" onClick={() => sel !== null && reorient(sel, 'turn')} disabled={sel === null} data-testid="sn-turn">
          <TurnIcon /> Turn
        </Button>
        <Button size="sm" variant="ghost" onClick={() => sel !== null && reorient(sel, 'flip')} disabled={sel === null} data-testid="sn-flip">
          <FlipIcon /> Flip
        </Button>
        <Button size="sm" variant="ghost" onClick={() => commit(M.clearBoard(s))} disabled={placed === 0}>
          <EraseIcon size={20} /> Clear
        </Button>
      </div>
      <div class="sn-tray" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} data-testid="sn-tray">
        {s.place.map((p, i) => {
          if (p.at || i === lifted) return <div key={i} class="sn-slot is-empty" aria-hidden="true" />
          const cells = M.shapeOf(s, i)
          const { w, h } = extent(cells)
          return (
            <div
              key={i}
              class={i === sel ? 'sn-slot is-sel' : 'sn-slot'}
              data-slot={i}
              role="button"
              aria-label={`Piece ${i + 1}, ${cells.length} cells`}
              onPointerDown={(e) => onTrayDown(e, i)}
            >
              <svg viewBox={`-0.06 -0.06 ${w + 0.12} ${h + 0.12}`} style={{ width: `${((w + 0.12) / maxExt) * 100}%`, height: `${((h + 0.12) / maxExt) * 100}%` }}>
                <PieceShape cells={cells} i={i} />
              </svg>
            </div>
          )
        })}
      </div>
      {drag && (
        <div
          class={drag.valid ? 'sn-drag is-ok' : 'sn-drag'}
          style={(() => {
            const { w, h } = extent(M.shapeOf(s, drag.piece))
            return { left: `${drag.left}px`, top: `${drag.top}px`, width: `${w * drag.cell}px`, height: `${h * drag.cell}px` }
          })()}
        >
          {(() => {
            const cells = M.shapeOf(s, drag.piece)
            const { w, h } = extent(cells)
            return (
              <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%">
                <PieceShape cells={cells} i={drag.piece} />
              </svg>
            )
          })()}
        </div>
      )}
    </div>
  )
}

const TurnIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 12a8 8 0 1 1-2.3-5.6" />
    <path d="M20 4v4h-4" />
  </svg>
)

const FlipIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3v18" stroke-dasharray="2 3" />
    <path d="M9 7L4 17h5z" />
    <path d="M15 7l5 10h-5z" />
  </svg>
)
