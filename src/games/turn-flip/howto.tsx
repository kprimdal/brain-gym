import type { HowToFigure } from '../../lib/types'
import { frame2, type Cell2 } from './shapes'

/** An L of five cells: it has no symmetry, so its mirror image is never just a turn of it. */
export const EXAMPLE: Cell2[] = [
  [0, 0],
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 3],
]

/** One panel as in the game: the figure turned by `angle` degrees, mirrored first if asked. */
function Panel({ x, y, size, angle, mirrored }: { x: number; y: number; size: number; angle: number; mirrored: boolean }) {
  const { cx, cy, r } = frame2(EXAMPLE)
  const k = (size * 0.84) / (2 * (r + 0.25))
  return (
    <g>
      <rect class="hf-cell" x={x} y={y} width={size} height={size} rx={8} />
      <g transform={`translate(${x + size / 2} ${y + size / 2}) scale(${k}) rotate(${angle}) scale(${mirrored ? -1 : 1} 1) translate(${-cx} ${-cy})`}>
        {EXAMPLE.map(([cx2, cy2]) => (
          <rect key={`${cx2},${cy2}`} class="hf-cell-on" x={cx2 + 0.04} y={cy2 + 0.04} width={0.92} height={0.92} rx={0.08} vector-effect="non-scaling-stroke" />
        ))}
      </g>
    </g>
  )
}

function Pairs() {
  const p = 62
  const gap = 6
  const y = 6
  const a = 12
  const b = a + 2 * p + gap + 36
  return (
    <svg class="hf" viewBox="0 0 320 96" role="img" aria-label="Left pair: the right figure is the left one turned, answer Same. Right pair: the right figure is the left one flipped and turned, answer Mirror">
      <Panel x={a} y={y} size={p} angle={0} mirrored={false} />
      <Panel x={a + p + gap} y={y} size={p} angle={90} mirrored={false} />
      <text class="hf-text" x={a + p + gap / 2} y={y + p + 16} font-size={14}>
        Same
      </text>
      <Panel x={b} y={y} size={p} angle={0} mirrored={false} />
      <Panel x={b + p + gap} y={y} size={p} angle={90} mirrored={true} />
      <text class="hf-text" x={b + p + gap / 2} y={y + p + 16} font-size={14}>
        Mirror
      </text>
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Pairs, caption: 'Left pair: only turned, so Same. Right pair: flipped over too, so Mirror.' },
]
