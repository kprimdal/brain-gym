import { useEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { EraseIcon, EyeIcon, UndoIcon } from '../../ui/icons'
import { generateLoop, geometry, lineCount, type LoopPuzzle } from './engine'
import * as M from './model'
import './fence.css'

function usePuzzle(level: number, seed: number, skip: boolean): LoopPuzzle | null {
  const [puzzle, setPuzzle] = useState<LoopPuzzle | null>(null)
  useEffect(() => {
    if (skip) return
    let done = false
    let worker: Worker | null = null
    const fallback = () => {
      setTimeout(() => !done && setPuzzle(generateLoop(level, createRng(seed))), 30)
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<LoopPuzzle>) => !done && setPuzzle(e.data)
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

export function Fence(props: GameProps) {
  const saved = M.isFenceState(props.savedState) ? props.savedState : undefined
  const puzzle = usePuzzle(props.level, props.seed, !!saved)
  const initial = saved ?? (puzzle ? M.newState(puzzle) : null)
  if (!initial) {
    return (
      <div class="fn-generating" role="status">
        <span class="fn-spinner" aria-hidden="true" />
        Preparing puzzle…
      </div>
    )
  }
  return <Board {...props} initial={initial} />
}

const PAD = 0.45

interface Hit {
  edge: number
  dist: number
  second: number
}

/** The edge nearest to a point in board units, with the distance to the runner-up. */
function nearestEdge(rows: number, cols: number, x: number, y: number): Hit | null {
  const H = (rows + 1) * cols
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  // Horizontal candidate.
  const hr = clamp(Math.round(y), 0, rows)
  const hc = clamp(Math.floor(x), 0, cols - 1)
  const hdx = x < hc ? hc - x : x > hc + 1 ? x - hc - 1 : 0
  const hd = Math.hypot(y - hr, hdx)
  // Vertical candidate.
  const vc = clamp(Math.round(x), 0, cols)
  const vr = clamp(Math.floor(y), 0, rows - 1)
  const vdy = y < vr ? vr - y : y > vr + 1 ? y - vr - 1 : 0
  const vd = Math.hypot(x - vc, vdy)
  if (hd <= vd) return { edge: hr * cols + hc, dist: hd, second: vd }
  return { edge: H + vr * (cols + 1) + vc, dist: vd, second: hd }
}

function edgeLine(rows: number, cols: number, e: number): [number, number, number, number] {
  const H = (rows + 1) * cols
  if (e < H) {
    const r = Math.floor(e / cols)
    const c = e % cols
    return [c, r, c + 1, r]
  }
  const k = e - H
  const r = Math.floor(k / (cols + 1))
  const c = k % (cols + 1)
  return [c, r, c, r + 1]
}

function crossedAll(g: ReturnType<typeof geometry>, marks: number[], cell: number): boolean {
  for (let i = 0; i < 4; i++) if (marks[g.cellEdges[cell * 4 + i]] !== M.CROSS) return false
  return true
}

function Board({ initial, paused, level, onSaveState, onFinish }: GameProps & { initial: M.FenceState }) {
  const [s, setS] = useState(initial)
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const stroke = useRef<null | { from: number; to: number; last: number; id: number }>(null)
  const live = useRef(s)
  live.current = s

  const { rows, cols, clues } = s.puzzle
  const g = geometry(rows, cols)

  const commit = (next: M.FenceState) => {
    if (finished.current) return
    next = { ...next, elapsedMs: Math.round(clock.now()) }
    live.current = next
    setS(next)
    onSaveState?.(next)
    if (M.isSolved(next)) {
      finished.current = true
      const summary = next.mistakes
        ? `Closed the loop with ${next.mistakes} mistake${next.mistakes === 1 ? '' : 's'} shown.`
        : next.check
          ? 'Closed the loop with no mistakes shown.'
          : 'Closed the loop without the checker.'
      setTimeout(
        () => onFinish({ completed: true, score: M.fenceScore(level, next.mistakes, next.elapsedMs), mistakes: next.mistakes, summary }),
        500,
      )
    }
  }

  const toBoard = (clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return [p.x, p.y]
  }

  const onDown = (e: PointerEvent) => {
    if (paused || finished.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    const pt = toBoard(e.clientX, e.clientY)
    if (!pt) return
    const hit = nearestEdge(rows, cols, pt[0], pt[1])
    // Ignore taps in the middle of a cell, where no edge is clearly meant.
    if (!hit || hit.dist > 0.42 || (hit.dist > 0.3 && hit.second - hit.dist < 0.06)) return
    e.preventDefault()
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    const cur = live.current
    const from = cur.marks[hit.edge]
    const to = M.nextMark(from)
    stroke.current = { from, to, last: hit.edge, id: e.pointerId }
    commit(M.setMark(M.beginStroke(cur), hit.edge, to))
  }

  const onMove = (e: PointerEvent) => {
    const st = stroke.current
    if (!st || st.id !== e.pointerId || paused) return
    const pt = toBoard(e.clientX, e.clientY)
    if (!pt) return
    const hit = nearestEdge(rows, cols, pt[0], pt[1])
    // Near a dot two edges are about as close; skip until one is clearly meant.
    if (!hit || hit.dist > 0.28 || hit.second - hit.dist < 0.15 || hit.edge === st.last) return
    st.last = hit.edge
    // Painting only changes edges that were in the same state as the first one.
    const cur = live.current
    if (cur.marks[hit.edge] !== st.from) return
    commit(M.setMark(cur, hit.edge, st.to))
  }

  const onUp = (e: PointerEvent) => {
    if (stroke.current?.id === e.pointerId) stroke.current = null
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || e.altKey || e.metaKey) return
      if ((e.ctrlKey && e.key.toLowerCase() === 'z') || e.key === 'u') {
        e.preventDefault()
        commit(M.undo(live.current))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused])

  const lines = s.marks.map((m) => (m === M.LINE ? 1 : 0))
  const empty = s.marks.every((m) => m === M.EMPTY)

  const edges = []
  const marks = []
  for (let e = 0; e < g.edges; e++) {
    const [x1, y1, x2, y2] = edgeLine(rows, cols, e)
    const m = s.marks[e]
    const wrong = s.check && M.isWrong(s, e)
    if (m === M.LINE) {
      marks.push(<line key={`l${e}`} class={wrong ? 'fn-line is-wrong' : 'fn-line'} x1={x1} y1={y1} x2={x2} y2={y2} data-edge={e} />)
    } else {
      edges.push(<line key={`g${e}`} class="fn-guide" x1={x1} y1={y1} x2={x2} y2={y2} />)
      if (m === M.CROSS) {
        const cx = (x1 + x2) / 2
        const cy = (y1 + y2) / 2
        const d = 0.09
        marks.push(
          <path
            key={`x${e}`}
            class={wrong ? 'fn-cross is-wrong' : 'fn-cross'}
            d={`M${cx - d} ${cy - d}L${cx + d} ${cy + d}M${cx + d} ${cy - d}L${cx - d} ${cy + d}`}
            data-cross={e}
          />,
        )
      }
    }
  }

  const numbers = []
  for (let c = 0; c < rows * cols; c++) {
    const k = clues[c]
    if (k < 0) continue
    const n = lineCount(g, lines, c)
    // A zero is done only once all its sides are crossed; other numbers once the count matches.
    const done = k === 0 ? crossedAll(g, s.marks, c) : n === k
    const cls = n > k ? 'fn-num is-over' : done ? 'fn-num is-done' : 'fn-num'
    numbers.push(
      <text key={`n${c}`} class={cls} x={(c % cols) + 0.5} y={Math.floor(c / cols) + 0.5}>
        {k}
      </text>,
    )
  }

  const dots = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) dots.push(<circle key={`d${r}.${c}`} class="fn-dot" cx={c} cy={r} r={0.065} />)

  return (
    <div class="fn">
      <p class="fn-status" aria-live="polite">
        {empty ? 'Tap an edge: line, then cross, then clear.' : s.check ? 'Check is on: wrong marks show in red.' : ' '}
      </p>
      <div class="fn-fit">
        <svg
          ref={svgRef}
          class="fn-board"
          viewBox={`${-PAD} ${-PAD} ${cols + 2 * PAD} ${rows + 2 * PAD}`}
          role="img"
          aria-label={`Loop puzzle, ${rows} by ${cols}`}
          data-testid="fn-board"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <rect class="fn-bg" x={-PAD} y={-PAD} width={cols + 2 * PAD} height={rows + 2 * PAD} rx={0.25} />
          {edges}
          {numbers}
          {marks}
          {dots}
        </svg>
      </div>
      <div class="fn-tools">
        <Button size="sm" variant="ghost" onClick={() => commit(M.undo(s))} disabled={s.history.length === 0}>
          <UndoIcon size={20} /> Undo
        </Button>
        <Button size="sm" variant="ghost" onClick={() => commit(M.clear(s))} disabled={empty}>
          <EraseIcon size={20} /> Clear
        </Button>
        <Button size="sm" variant="ghost" active={s.check} onClick={() => commit(M.toggleCheck(s))}>
          <EyeIcon size={20} /> Check
        </Button>
      </div>
    </div>
  )
}
