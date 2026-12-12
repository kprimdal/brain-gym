import type { HowToFigure } from '../../lib/types'

const SHOWN = [4, 7, 2]
const TYPED = SHOWN.slice().reverse()

/** An arrow from x1,y1 to x2,y2 with its head at the end. */
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const a = Math.atan2(y2 - y1, x2 - x1)
  const h = 7
  const p = (da: number) => `${x2 - h * Math.cos(a + da)} ${y2 - h * Math.sin(a + da)}`
  return <path class="hf-line-accent" d={`M${x1} ${y1}L${x2} ${y2}M${p(0.5)}L${x2} ${y2}L${p(-0.5)}`} />
}

function Backwards() {
  const xs = [150, 200, 250]
  const card = 38
  const cardY = 8
  const slotW = 32
  const slotH = 40
  const slotY = 92
  const from = cardY + card + 6
  const to = slotY - 6
  return (
    <svg class="hf" viewBox="0 0 320 140" role="img" aria-label="Shown: 4, then 7, then 2. Typed: 2, 7, 4. Crossed arrows show the first and last digits swap places">
      <text class="hf-text-soft" x={56} y={cardY + card / 2} font-size={13}>
        Shown
      </text>
      <text class="hf-text-soft" x={56} y={slotY + slotH / 2} font-size={13}>
        You type
      </text>
      {SHOWN.map((d, k) => (
        <g key={`s${k}`}>
          <rect class="hf-cell" x={xs[k] - card / 2} y={cardY} width={card} height={card} rx={6} />
          <text class="hf-text" x={xs[k]} y={cardY + card / 2} font-size={22}>
            {d}
          </text>
        </g>
      ))}
      {/* The middle digit stays put, so only the outer two get arrows: a plain X. */}
      {SHOWN.map((_, k) =>
        k === SHOWN.length - 1 - k ? null : <Arrow key={`a${k}`} x1={xs[k]} y1={from} x2={xs[SHOWN.length - 1 - k]} y2={to} />,
      )}
      {TYPED.map((d, k) => (
        <g key={`t${k}`}>
          <rect class="hf-cell-hi" x={xs[k] - slotW / 2} y={slotY} width={slotW} height={slotH} rx={5} />
          <text class="hf-text" x={xs[k]} y={slotY + slotH / 2} font-size={22}>
            {d}
          </text>
        </g>
      ))}
    </svg>
  )
}

export const figures: HowToFigure[] = [{ Figure: Backwards, caption: 'Shown 4 7 2, you type 2 7 4: the last digit shown comes first.' }]
