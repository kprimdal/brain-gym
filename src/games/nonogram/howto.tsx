import type { HowToFigure } from '../../lib/types'

function Tick({ x, y }: { x: number; y: number }) {
  return <path class="hf-ok" d={`M${x - 8} ${y}l5.5 6l10.5 -12`} />
}
function Cross({ x, y }: { x: number; y: number }) {
  return <path class="hf-bad" d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />
}

/** The game's cross mark for a cell known to be blank. */
function XMark({ x, y, s }: { x: number; y: number; s: number }) {
  const a = s * 0.28
  return <path class="hf-line-soft" d={`M${x + a} ${y + a}L${x + s - a} ${y + s - a}M${x + s - a} ${y + a}L${x + a} ${y + s - a}`} />
}

/** A row of cells; '#' shaded, '.' blank, 'g' a blank in the gap between runs, underlined. */
function Row({ x, y, s, pattern }: { x: number; y: number; s: number; pattern: string }) {
  return (
    <g>
      {[...pattern].map((p, i) => (
        <g key={i}>
          <rect class="hf-cell" x={x + i * s} y={y} width={s} height={s} />
          {p === '#' ? <rect class="hf-cell-on" x={x + i * s + 1.5} y={y + 1.5} width={s - 3} height={s - 3} rx="2" /> : null}
          {p === 'g' ? <path class="hf-line-accent" d={`M${x + i * s + 5} ${y + s + 5}H${x + (i + 1) * s - 5}`} /> : null}
        </g>
      ))}
      <rect class="hf-frame" x={x} y={y} width={pattern.length * s} height={s} />
    </g>
  )
}

/** Clue 3 1: a run of three, at least one blank, then a run of one. Without the gap it reads as 4. */
function RowClue() {
  const s = 26
  const x = 78
  const rows: [string, boolean][] = [
    ['###g#..', true],
    ['.###gg#', true],
    ['####...', false],
  ]
  return (
    <svg class="hf" viewBox="0 0 320 118" role="img" aria-label="Three rows with the clue 3 1. A run of three, a gap, then one shaded cell is right, wherever it sits. Four shaded cells in a row with no gap is wrong">
      {rows.map(([p, ok], k) => {
        const y = 4 + k * (s + 14)
        return (
          <g key={k}>
            <text class="hf-text" x={x - 10} y={y + s / 2 + 0.5} font-size="13" style={{ textAnchor: 'end' }}>
              3 1
            </text>
            <Row x={x} y={y} s={s} pattern={p} />
            {ok ? <Tick x={x + 7 * s + 26} y={y + s / 2} /> : <Cross x={x + 7 * s + 26} y={y + s / 2} />}
          </g>
        )
      })}
    </svg>
  )
}

/** A solved 5×5 house. Rows: 1, 3, 5, 1 1, 1 1. Columns: 1, 4, 3, 4, 1. */
const HOUSE = ['..#..', '.###.', '#####', '.#.#.', '.#.#.']
const ROW_CLUES = ['1', '3', '5', '1 1', '1 1']
const COL_CLUES = ['1', '4', '3', '4', '1']

function Solved() {
  const s = 22
  const x = 132
  const y = 24
  return (
    <svg class="hf" viewBox="0 0 320 140" role="img" aria-label="A solved five by five grid showing a house. Every row and column matches its clues, and the blank cells carry a cross">
      {COL_CLUES.map((c, i) => (
        <text key={`c${i}`} class="hf-text" x={x + i * s + s / 2} y={y - 10} font-size="13">
          {c}
        </text>
      ))}
      {ROW_CLUES.map((c, i) => (
        <text key={`r${i}`} class="hf-text" x={x - 9} y={y + i * s + s / 2 + 0.5} font-size="13" style={{ textAnchor: 'end' }}>
          {c}
        </text>
      ))}
      {HOUSE.map((row, r) =>
        [...row].map((p, c) => (
          <g key={`${r}-${c}`}>
            <rect class="hf-cell" x={x + c * s} y={y + r * s} width={s} height={s} />
            {p === '#' ? <rect class="hf-cell-on" x={x + c * s + 1.5} y={y + r * s + 1.5} width={s - 3} height={s - 3} rx="2" /> : <XMark x={x + c * s} y={y + r * s} s={s} />}
          </g>
        )),
      )}
      <rect class="hf-frame" x={x} y={y} width={5 * s} height={5 * s} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: RowClue, caption: 'Clue 3 1: a run of 3, then a run of 1, with at least one blank cell between.' },
  { Figure: Solved, caption: 'Solved: every row and column matches its clues. A cross marks a cell you know is blank.' },
]
