import type { HowToFigure } from '../../lib/types'

type Dir = 'left' | 'right' | 'up' | 'down'

/** The game's chevron, centred on (cx, cy); `dir` is the side of the smaller digit. */
function Sign({ cx, cy, dir, bad = false }: { cx: number; cy: number; dir: Dir; bad?: boolean }) {
  const rot = { left: 0, up: 90, right: 180, down: 270 }[dir]
  return <path class={bad ? 'hf-bad' : 'hf-line-accent'} d={`M${cx + 3.5} ${cy - 6.5}L${cx - 3.5} ${cy}L${cx + 3.5} ${cy + 6.5}`} transform={`rotate(${rot} ${cx} ${cy})`} />
}

function Cell({ x, y, s, d, given = false, bad = false }: { x: number; y: number; s: number; d: number; given?: boolean; bad?: boolean }) {
  return (
    <g>
      <rect class={bad ? 'hf-cell-bad' : given ? 'hf-cell-soft' : 'hf-cell'} x={x} y={y} width={s} height={s} rx="5" />
      <text class={bad ? 'hf-text-bad' : given ? 'hf-text' : 'hf-text-accent'} x={x + s / 2} y={y + s / 2 + 1} font-size={s * 0.5}>
        {d}
      </text>
    </g>
  )
}

function Tick({ x, y }: { x: number; y: number }) {
  return <path class="hf-ok" d={`M${x - 8} ${y}l5.5 6l10.5 -12`} />
}
function Cross({ x, y }: { x: number; y: number }) {
  return <path class="hf-bad" d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />
}

/** The arrow points at the smaller digit: 2 < 4 is right, 4 < 2 is wrong. */
function Pair() {
  const s = 40
  const g = 20
  const y = 6
  const pair = (x: number, a: number, b: number, bad: boolean) => (
    <g>
      <Cell x={x} y={y} s={s} d={a} bad={bad} />
      <Sign cx={x + s + g / 2} cy={y + s / 2} dir="left" bad={bad} />
      <Cell x={x + s + g} y={y} s={s} d={b} bad={bad} />
    </g>
  )
  return (
    <svg class="hf" viewBox="0 0 320 52" role="img" aria-label="Two pairs of cells with an arrow pointing left. 2 then 4 is right, because the arrow points at the smaller digit. 4 then 2 is wrong">
      {pair(22, 2, 4, false)}
      <Tick x={140} y={y + s / 2} />
      {pair(178, 4, 2, true)}
      <Cross x={298} y={y + s / 2} />
    </svg>
  )
}

/** A solved 4×4. Each row and column holds 1 to 4 once, and every arrow points at the smaller digit. */
const GRID = [
  [3, 1, 4, 2],
  [1, 4, 2, 3],
  [4, 2, 3, 1],
  [2, 3, 1, 4],
]
const GIVEN = new Set(['0-2', '3-0'])
/** [row, col, dir] for a sign to the right of (row, col) when dir is left/right, below it when up/down. */
const SIGNS: [number, number, Dir][] = [
  [0, 0, 'right'], // 3 > 1
  [1, 2, 'left'], // 2 < 3
  [3, 1, 'right'], // 3 > 1
  [1, 0, 'up'], // 1 above 4
  [0, 2, 'down'], // 4 above 2
  [2, 3, 'up'], // 1 above 4
]

function Solved() {
  const s = 30
  const g = 13
  const x = (320 - (4 * s + 3 * g)) / 2
  const y = 4
  const at = (k: number) => k * (s + g)
  return (
    <svg class="hf" viewBox="0 0 320 166" role="img" aria-label="A solved four by four grid. Every row and column holds 1 to 4 once, and every arrow points at the smaller digit">
      {GRID.map((row, r) => row.map((d, c) => <Cell key={`${r}-${c}`} x={x + at(c)} y={y + at(r)} s={s} d={d} given={GIVEN.has(`${r}-${c}`)} />))}
      {SIGNS.map(([r, c, dir]) =>
        dir === 'left' || dir === 'right' ? (
          <Sign key={`${r}-${c}-${dir}`} cx={x + at(c) + s + g / 2} cy={y + at(r) + s / 2} dir={dir} />
        ) : (
          <Sign key={`${r}-${c}-${dir}`} cx={x + at(c) + s / 2} cy={y + at(r) + s + g / 2} dir={dir} />
        ),
      )}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Pair, caption: 'The arrow points at the smaller digit, like < and >.' },
  { Figure: Solved, caption: 'Solved: each row and column holds 1 to 4 once, and every arrow holds.' },
]
