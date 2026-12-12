import type { HowToFigure } from '../../lib/types'

const CS = 13
const GAP = 2
const SIDE = 3 * CS + 2 * GAP
const STEP = 58
const TOP = 20

/** A small 3 by 3 grid with one square lit. */
function Mini({ x, y, lit }: { x: number; y: number; lit: number }) {
  const cells = []
  for (let i = 0; i < 9; i++)
    cells.push(
      <rect key={i} class={i === lit ? 'hf-cell-on' : 'hf-cell'} x={x + (i % 3) * (CS + GAP)} y={y + Math.floor(i / 3) * (CS + GAP)} width={CS} height={CS} rx={3} />,
    )
  return <g>{cells}</g>
}

/**
 * Steps in time, left to right. The step at index `match` lights the same
 * square as the step `n` before it: an arc links the two and a Match button
 * sits under the later one.
 */
function Steps({ positions, n, match }: { positions: number[]; n: number; match: number }) {
  const x0 = (320 - ((positions.length - 1) * STEP + SIDE)) / 2
  const cx = (i: number) => x0 + i * STEP + SIDE / 2
  const bottom = TOP + SIDE + 4
  const a = cx(match)
  const b = cx(match - n)
  const sag = 12 + 6 * n
  return (
    <svg
      class="hf"
      viewBox="0 0 320 112"
      role="img"
      aria-label={`${n}-back: ${positions.length} steps in a row; step ${match + 1} lights the same square as step ${match + 1 - n}, so it is a match`}
    >
      {positions.map((lit, i) => (
        <g key={i}>
          <text class={i === match ? 'hf-text-accent' : 'hf-text-soft'} x={cx(i)} y={9} font-size={12}>
            {i + 1}
          </text>
          <Mini x={x0 + i * STEP} y={TOP} lit={lit} />
        </g>
      ))}
      <path class="hf-line-accent" d={`M${a} ${bottom}Q${(a + b) / 2} ${bottom + 2 * sag} ${b} ${bottom}`} />
      <path class="hf-line-accent" d={`M${b - 5} ${bottom + 7}L${b} ${bottom}L${b + 6} ${bottom + 5}`} />
      <rect class="hf-cell-hi" x={a - 4} y={88} width={48} height={20} rx={6} />
      <text class="hf-text" x={a + 20} y={98} font-size={12}>
        Match
      </text>
    </svg>
  )
}

const OneBack = () => <Steps positions={[0, 8, 8, 4]} n={1} match={2} />
const TwoBack = () => <Steps positions={[2, 4, 2, 6, 0]} n={2} match={2} />

export const figures: HowToFigure[] = [
  { Figure: OneBack, caption: '1-back: step 3 lights the same square as step 2, just before it. Tap Match.' },
  { Figure: TwoBack, caption: '2-back: step 3 lights the same square as step 1, two steps earlier. Tap Match.' },
]
