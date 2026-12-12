import type { HowToFigure } from '../../lib/types'

/** A segment between two grid points, in cells: [x1, y1, x2, y2]. */
type Seg = [number, number, number, number]

/** The outline of a set of cells ("r,c"), as unit edges: the loop around them. */
function loopAround(inside: Set<string>): Seg[] {
  const out: Seg[] = []
  for (const key of inside) {
    const [r, c] = key.split(',').map(Number)
    if (!inside.has(`${r - 1},${c}`)) out.push([c, r, c + 1, r])
    if (!inside.has(`${r + 1},${c}`)) out.push([c, r + 1, c + 1, r + 1])
    if (!inside.has(`${r},${c - 1}`)) out.push([c, r, c, r + 1])
    if (!inside.has(`${r},${c + 1}`)) out.push([c + 1, r, c + 1, r + 1])
  }
  return out
}

/** How many sides of cell r,c the loop uses: its neighbours on the other side of the loop. */
function sidesUsed(inside: Set<string>, r: number, c: number): number {
  const me = inside.has(`${r},${c}`)
  let n = 0
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    if (inside.has(`${r + dr},${c + dc}`) !== me) n++
  return n
}

/** A small board drawn like the game's: dots on the corners, faint guides, loop lines on top. */
function Board({
  x,
  y,
  rows,
  cols,
  s,
  lines = [],
  clues = [],
  crosses = [],
}: {
  x: number
  y: number
  rows: number
  cols: number
  s: number
  lines?: Seg[]
  clues?: [number, number, number][]
  crosses?: [number, number][]
}) {
  const pad = s * 0.35
  const guides = []
  for (let r = 0; r <= rows; r++) guides.push(<line key={`h${r}`} class="hf-line-soft hf-dash" x1={x} y1={y + r * s} x2={x + cols * s} y2={y + r * s} />)
  for (let c = 0; c <= cols; c++) guides.push(<line key={`v${c}`} class="hf-line-soft hf-dash" x1={x + c * s} y1={y} x2={x + c * s} y2={y + rows * s} />)
  const dots = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) dots.push(<circle key={`${r},${c}`} class="hf-dot" cx={x + c * s} cy={y + r * s} r={2.2} />)
  return (
    <g>
      <rect class="hf-cell" x={x - pad} y={y - pad} width={cols * s + 2 * pad} height={rows * s + 2 * pad} rx={6} />
      {guides}
      {clues.map(([r, c, k]) => (
        <text key={`n${r},${c}`} class="hf-text" x={x + (c + 0.5) * s} y={y + (r + 0.5) * s} font-size={s * 0.5}>
          {k}
        </text>
      ))}
      {lines.map(([x1, y1, x2, y2], i) => (
        <line key={`l${i}`} class="hf-line-accent" x1={x + x1 * s} y1={y + y1 * s} x2={x + x2 * s} y2={y + y2 * s} />
      ))}
      {crosses.map(([cx, cy], i) => {
        const d = 4
        const px = x + cx * s
        const py = y + cy * s
        return <path key={`x${i}`} class="hf-line-soft" d={`M${px - d} ${py - d}L${px + d} ${py + d}M${px + d} ${py - d}L${px - d} ${py + d}`} />
      })}
      {dots}
    </g>
  )
}

/** A short arrow pointing right, centred on x,y. */
function ArrowRight({ x, y, w = 24 }: { x: number; y: number; w?: number }) {
  return <path class="hf-line-soft" d={`M${x - w / 2} ${y}H${x + w / 2}M${x + w / 2 - 6} ${y - 5}L${x + w / 2} ${y}L${x + w / 2 - 6} ${y + 5}`} />
}

// The worked example: a 3 by 3 board and the region the loop goes around.
const INSIDE = new Set(['0,0', '0,1', '1,1', '2,1', '2,2'])
const SHOWN: [number, number][] = [
  [0, 0],
  [0, 2],
  [1, 0],
  [1, 1],
  [2, 2],
]
const CLUES = SHOWN.map(([r, c]): [number, number, number] => [r, c, sidesUsed(INSIDE, r, c)])

function Solved() {
  const s = 28
  return (
    <svg class="hf" viewBox="0 0 320 112" role="img" aria-label="A 3 by 3 puzzle with numbers, then the same puzzle with the loop drawn: each number equals the sides the loop uses around it">
      <Board x={46} y={14} rows={3} cols={3} s={s} clues={CLUES} />
      <ArrowRight x={160} y={56} w={28} />
      <Board x={190} y={14} rows={3} cols={3} s={s} clues={CLUES} lines={loopAround(INSIDE)} />
    </svg>
  )
}

// Right and wrong: a loop around an L of four cells, then the same with a gap, then with a spur.
const L_SHAPE = loopAround(new Set(['0,0', '0,1', '0,2', '1,2']))
const isSeg = (a: Seg, b: Seg) => a.every((v, i) => v === b[i])
const GAP: Seg = [0, 1, 1, 1]
const SPUR: Seg = [1, 1, 1, 2]

function Shapes() {
  const s = 22
  const y = 12
  const mark = 92
  const xs = [21, 120, 219]
  return (
    <svg class="hf" viewBox="0 0 320 108" role="img" aria-label="Three drawings: a closed loop is right; a loop with a gap has loose ends and is wrong; a loop with an extra branch is wrong">
      <Board x={xs[0]} y={y} rows={2} cols={3} s={s} lines={L_SHAPE} />
      <Board x={xs[1]} y={y} rows={2} cols={3} s={s} lines={L_SHAPE.filter((e) => !isSeg(e, GAP))} />
      <circle class="hf-bad" cx={xs[1]} cy={y + s} r={6} />
      <circle class="hf-bad" cx={xs[1] + s} cy={y + s} r={6} />
      <Board x={xs[2]} y={y} rows={2} cols={3} s={s} lines={[...L_SHAPE, SPUR]} />
      <circle class="hf-bad" cx={xs[2] + s} cy={y + s} r={6} />
      <path class="hf-ok" d={`M${xs[0] + 33 - 8} ${mark}l6 6l12 -12`} />
      <path class="hf-bad" d={`M${xs[1] + 33 - 7} ${mark - 7}l14 14m0 -14l-14 14`} />
      <path class="hf-bad" d={`M${xs[2] + 33 - 7} ${mark - 7}l14 14m0 -14l-14 14`} />
    </svg>
  )
}

/** One edge in each state a tap steps through. */
function TapCycle() {
  const y = 34
  const w = 36
  const step = 80
  const x0 = 22
  const edge = (i: number, state: 'empty' | 'line' | 'cross') => {
    const x = x0 + i * step
    return (
      <g key={i}>
        {state === 'line' ? (
          <line class="hf-line-accent" x1={x} y1={y} x2={x + w} y2={y} />
        ) : (
          <line class="hf-line-soft hf-dash" x1={x} y1={y} x2={x + w} y2={y} />
        )}
        {state === 'cross' && <path class="hf-line-soft" d={`M${x + w / 2 - 5} ${y - 5}l10 10m0 -10l-10 10`} />}
        <circle class="hf-dot" cx={x} cy={y} r={2.6} />
        <circle class="hf-dot" cx={x + w} cy={y} r={2.6} />
      </g>
    )
  }
  const arrow = (i: number) => {
    const cx = x0 + i * step + w + (step - w) / 2
    return (
      <g key={`a${i}`}>
        <text class="hf-text-soft" x={cx} y={y - 14} font-size={11}>
          tap
        </text>
        <ArrowRight x={cx} y={y} w={22} />
      </g>
    )
  }
  return (
    <svg class="hf" viewBox="0 0 320 56" role="img" aria-label="Tapping an edge: empty, then a line, then a cross, then empty again">
      {edge(0, 'empty')}
      {arrow(0)}
      {edge(1, 'line')}
      {arrow(1)}
      {edge(2, 'cross')}
      {arrow(2)}
      {edge(3, 'empty')}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Solved, caption: 'Each number says how many of its four sides the loop uses.' },
  { Figure: Shapes, caption: 'One closed loop. No gaps or loose ends, and no branches.' },
  { Figure: TapCycle, caption: 'Tap an edge for a line, again for a cross (no line here), again to clear.' },
]
