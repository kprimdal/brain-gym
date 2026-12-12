import type { HowToFigure } from '../../lib/types'

/** The trail in the pictures: cells of a 3 by 3 grid in the order they light. */
const TRAIL = [1, 6, 5]

/** A 3 by 3 grid. `lit` squares are filled, `marks` put a number (and a style) in a square. */
function Grid({
  x,
  y,
  cs,
  gap,
  lit = -1,
  marks = {},
}: {
  x: number
  y: number
  cs: number
  gap: number
  lit?: number
  marks?: Record<number, { n: number; bad?: boolean }>
}) {
  const out = []
  for (let i = 0; i < 9; i++) {
    const cx = x + (i % 3) * (cs + gap)
    const cy = y + Math.floor(i / 3) * (cs + gap)
    const m = marks[i]
    const cls = i === lit ? 'hf-cell-on' : m ? (m.bad ? 'hf-cell-bad' : 'hf-cell-hi') : 'hf-cell'
    out.push(<rect key={i} class={cls} x={cx} y={cy} width={cs} height={cs} rx={Math.round(cs / 5)} />)
    if (m)
      out.push(
        <text key={`n${i}`} class={m.bad ? 'hf-text-bad' : 'hf-text'} x={cx + cs / 2} y={cy + cs / 2} font-size={Math.round(cs * 0.55)}>
          {m.n}
        </text>,
      )
  }
  return <g>{out}</g>
}

/** A short arrow pointing right, centred on x,y. */
function ArrowRight({ x, y, w = 24 }: { x: number; y: number; w?: number }) {
  return <path class="hf-line-soft" d={`M${x - w / 2} ${y}H${x + w / 2}M${x + w / 2 - 6} ${y - 5}L${x + w / 2} ${y}L${x + w / 2 - 6} ${y + 5}`} />
}

function WatchThenTap() {
  const mini = 14
  const mg = 2
  const miniSide = 3 * mini + 2 * mg
  const step = 52
  const mx = 10
  const my = 40
  const big = 26
  const bg = 4
  const bx = 216
  const by = 24
  return (
    <svg class="hf" viewBox="0 0 320 116" role="img" aria-label="Watch: three squares light one after another. Your turn: tap the same three squares in that order, 1, 2, 3">
      <text class="hf-text-soft" x={mx + step + miniSide / 2} y={12} font-size={12}>
        Watch
      </text>
      {TRAIL.map((cell, k) => (
        <g key={k}>
          <Grid x={mx + k * step} y={my} cs={mini} gap={mg} lit={cell} />
          <text class="hf-text-soft" x={mx + k * step + miniSide / 2} y={my + miniSide + 12} font-size={12}>
            {k + 1}
          </text>
        </g>
      ))}
      <ArrowRight x={(mx + 2 * step + miniSide + bx) / 2} y={my + miniSide / 2} w={26} />
      <text class="hf-text-soft" x={bx + (3 * big + 2 * bg) / 2} y={12} font-size={12}>
        Your turn
      </text>
      <Grid x={bx} y={by} cs={big} gap={bg} marks={Object.fromEntries(TRAIL.map((cell, k) => [cell, { n: k + 1 }]))} />
    </svg>
  )
}

function RightAndWrong() {
  const cs = 24
  const gap = 3
  const side = 3 * cs + 2 * gap
  const y = 6
  const ax = 56
  const bx = 186
  const mark = y + side + 18
  return (
    <svg class="hf" viewBox="0 0 320 116" role="img" aria-label="Tapping 1, 2, 3 in the order they lit is right. Tapping the third square second is wrong">
      <Grid x={ax} y={y} cs={cs} gap={gap} marks={{ [TRAIL[0]]: { n: 1 }, [TRAIL[1]]: { n: 2 }, [TRAIL[2]]: { n: 3 } }} />
      <path class="hf-ok" d={`M${ax + side / 2 - 8} ${mark}l6 6l12 -12`} />
      <Grid x={bx} y={y} cs={cs} gap={gap} marks={{ [TRAIL[0]]: { n: 1 }, [TRAIL[2]]: { n: 2, bad: true } }} />
      <path class="hf-bad" d={`M${bx + side / 2 - 7} ${mark - 7}l14 14m0 -14l-14 14`} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: WatchThenTap, caption: 'Squares light one at a time. Then tap the same squares in the same order.' },
  { Figure: RightAndWrong, caption: 'The order counts: a square tapped out of turn ends the try.' },
]
