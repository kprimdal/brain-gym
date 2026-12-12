import type { HowToFigure } from '../../lib/types'

/** A solved 9×9 (rows top to bottom). Every picture below takes its digits from here. */
const SOLVED = [
  '534678912',
  '672195348',
  '198342567',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
]

/** A 9×9 grid at (x, y) with cell size s: thin cell lines, thick box lines. */
function Grid({ x, y, s, hi }: { x: number; y: number; s: number; hi: (r: number, c: number) => boolean }) {
  const cells = []
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const on = hi(r, c)
      cells.push(<rect key={`c${r}-${c}`} class={on ? 'hf-cell-hi' : 'hf-cell'} x={x + c * s} y={y + r * s} width={s} height={s} />)
      if (on)
        cells.push(
          <text key={`t${r}-${c}`} class="hf-text" x={x + c * s + s / 2} y={y + r * s + s / 2 + 0.5} font-size="11">
            {SOLVED[r][c]}
          </text>,
        )
    }
  }
  const boxes = []
  for (let b = 0; b < 9; b++) {
    boxes.push(<rect key={`b${b}`} class="hf-frame" x={x + (b % 3) * 3 * s} y={y + Math.floor(b / 3) * 3 * s} width={3 * s} height={3 * s} />)
  }
  return (
    <g>
      {cells}
      {boxes}
    </g>
  )
}

/** One row, one column, one box: each holds 1 to 9 once. */
function RowColBox() {
  const s = 11
  const w = 9 * s
  const gap = (320 - 3 * w) / 2
  const xs = [0, w + gap, 2 * (w + gap)]
  return (
    <svg class="hf" viewBox="0 0 320 122" role="img" aria-label="Three sudoku grids: one row, one column and one 3 by 3 box, each filled with the digits 1 to 9 once">
      <Grid x={xs[0]} y={2} s={s} hi={(r) => r === 4} />
      <Grid x={xs[1]} y={2} s={s} hi={(_, c) => c === 6} />
      <Grid x={xs[2]} y={2} s={s} hi={(r, c) => r >= 6 && c >= 3 && c < 6} />
      <text class="hf-text-soft" x={xs[0] + w / 2} y={114} font-size="12">Row</text>
      <text class="hf-text-soft" x={xs[1] + w / 2} y={114} font-size="12">Column</text>
      <text class="hf-text-soft" x={xs[2] + w / 2} y={114} font-size="12">Box</text>
    </svg>
  )
}

/** The target cell's row, column and box already hold 1 to 8, so it must be 9. */
const TR = 4
const TC = 4
const GIVEN: [number, number, number][] = [
  // row 4
  [4, 0, 1],
  [4, 2, 2],
  [4, 7, 3],
  // column 4
  [0, 4, 4],
  [2, 4, 5],
  [7, 4, 6],
  // box
  [3, 3, 7],
  [5, 5, 8],
]

function OneLeft() {
  const s = 16
  const x = 6
  const y = 4
  const peer = (r: number, c: number) => r === TR || c === TC || (Math.floor(r / 3) === Math.floor(TR / 3) && Math.floor(c / 3) === Math.floor(TC / 3))
  const cells = []
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cls = r === TR && c === TC ? 'hf-cell-hi' : peer(r, c) ? 'hf-cell-soft' : 'hf-cell'
      cells.push(<rect key={`${r}-${c}`} class={cls} x={x + c * s} y={y + r * s} width={s} height={s} />)
    }
  }
  const boxes = []
  for (let b = 0; b < 9; b++) {
    boxes.push(<rect key={`b${b}`} class="hf-frame" x={x + (b % 3) * 3 * s} y={y + Math.floor(b / 3) * 3 * s} width={3 * s} height={3 * s} />)
  }
  // The candidates 1 to 9 on the right: 1 to 8 struck out, 9 circled.
  const lx = 178
  const step = 15
  const ly = 76
  return (
    <svg class="hf" viewBox="0 0 320 152" role="img" aria-label="A grid with one empty cell whose row, column and box already hold 1 to 8, so the only digit left is 9">
      {cells}
      {boxes}
      {GIVEN.map(([r, c, d]) => (
        <text key={`g${r}-${c}`} class="hf-text" x={x + c * s + s / 2} y={y + r * s + s / 2 + 0.5} font-size="12">
          {d}
        </text>
      ))}
      <text class="hf-text-accent" x={x + TC * s + s / 2} y={y + TR * s + s / 2 + 0.5} font-size="13">
        9
      </text>
      {Array.from({ length: 9 }, (_, k) => {
        const cx = lx + k * step
        return k < 8 ? (
          <g key={k}>
            <text class="hf-text-soft" x={cx} y={ly} font-size="13">
              {k + 1}
            </text>
            <path class="hf-line-soft" d={`M${cx - 5} ${ly + 5}L${cx + 5} ${ly - 5}`} />
          </g>
        ) : (
          <g key={k}>
            <circle class="hf-line-accent" cx={cx} cy={ly} r="8.5" style={{ strokeWidth: 2 }} />
            <text class="hf-text-accent" x={cx} y={ly} font-size="13">
              9
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: RowColBox, caption: 'Each row, each column and each 3×3 box holds 1 to 9, each digit once.' },
  { Figure: OneLeft, caption: 'This cell sees 1 to 8 in its row, column and box, so it must be 9.' },
]
