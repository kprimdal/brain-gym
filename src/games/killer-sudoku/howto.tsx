import type { HowToFigure } from '../../lib/types'

const S = 44
const IN = 4

function Tick({ x, y }: { x: number; y: number }) {
  return <path class="hf-ok" d={`M${x - 8} ${y}l5.5 6l10.5 -12`} />
}
function Cross({ x, y }: { x: number; y: number }) {
  return <path class="hf-bad" d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />
}

/** The sum in the cage's first cell, top left, as the game draws it. */
function Sum({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <text class="hf-text" x={x + 14} y={y + 15} font-size="11">
      {n}
    </text>
  )
}

/** An L-shaped cage of three cells summing to 12, then the sum written out. */
function OneCage() {
  const x = 40
  const y = 6
  // Cells: (0,0) (0,1) (1,1) in (row, col)
  const cells: [number, number, number][] = [
    [0, 0, 3],
    [0, 1, 4],
    [1, 1, 5],
  ]
  const outline = [
    [x + IN, y + IN],
    [x + 2 * S - IN, y + IN],
    [x + 2 * S - IN, y + 2 * S - IN],
    [x + S + IN, y + 2 * S - IN],
    [x + S + IN, y + S - IN],
    [x + IN, y + S - IN],
  ]
  return (
    <svg class="hf" viewBox="0 0 320 100" role="img" aria-label="A cage of three cells with the corner sum 12, holding 3, 4 and 5, which add up to 12">
      {cells.map(([r, c]) => (
        <rect key={`${r}${c}`} class="hf-cell" x={x + c * S} y={y + r * S} width={S} height={S} />
      ))}
      <path class="hf-line-soft hf-dash" d={`M${outline.map((p) => p.join(' ')).join('L')}Z`} />
      <Sum x={x} y={y} n={12} />
      {cells.map(([r, c, d]) => (
        <text key={`t${r}${c}`} class="hf-text-accent" x={x + c * S + S / 2 + (r === 0 && c === 0 ? 5 : 0)} y={y + r * S + S / 2 + (r === 0 && c === 0 ? 5 : 1)} font-size="18">
          {d}
        </text>
      ))}
      <text class="hf-text" x={226} y={y + S} font-size="17">
        3 + 4 + 5 = 12
      </text>
    </svg>
  )
}

/** Two cages of sum 10: 4 and 6 is right; 5 and 5 repeats a digit, so it is wrong. */
function NoRepeat() {
  const y = 4
  const cage = (x: number, a: number, b: number, bad: boolean) => (
    <g>
      <rect class={bad ? 'hf-cell-bad' : 'hf-cell'} x={x} y={y} width={S} height={S} />
      <rect class={bad ? 'hf-cell-bad' : 'hf-cell'} x={x + S} y={y} width={S} height={S} />
      <rect class="hf-line-soft hf-dash" x={x + IN} y={y + IN} width={2 * S - 2 * IN} height={S - 2 * IN} />
      <Sum x={x} y={y} n={10} />
      <text class={bad ? 'hf-text-bad' : 'hf-text-accent'} x={x + S / 2 + 5} y={y + S / 2 + 5} font-size="18">
        {a}
      </text>
      <text class={bad ? 'hf-text-bad' : 'hf-text-accent'} x={x + S + S / 2} y={y + S / 2 + 1} font-size="18">
        {b}
      </text>
    </g>
  )
  return (
    <svg class="hf" viewBox="0 0 320 52" role="img" aria-label="Two cages with sum 10. 4 and 6 is right. 5 and 5 is wrong because a digit repeats inside the cage">
      {cage(24, 4, 6, false)}
      <Tick x={134} y={y + S / 2} />
      {cage(176, 5, 5, true)}
      <Cross x={284} y={y + S / 2} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: OneCage, caption: 'The small number in the corner is the sum of the digits in its dashed cage.' },
  { Figure: NoRepeat, caption: 'Both add up to 10, but a digit may not repeat inside a cage.' },
]
