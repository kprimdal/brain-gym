import type { HowToFigure } from '../../lib/types'

const tick = (x: number, y: number) => `M${x - 7} ${y} l5 5 l9 -10`

// Number line from 0 to 2,000 drawn across x 20..300.
const X = (v: number) => 20 + v * 0.14
const EXACT = 1008 // 48 × 21
const TOL = 0.2 // level 1 margin
const BASE = 104
const TOP = 48
/** Height of the score shape at value v: full inside the margin, falling to nothing at three times it. */
const scoreY = (v: number) => {
  const err = Math.abs(v - EXACT) / EXACT
  const s = err <= TOL ? 1 : Math.max(0, 1 - (err - TOL) / (2 * TOL))
  return BASE - s * (BASE - TOP)
}

function Margin() {
  const z0 = X(EXACT * (1 - 3 * TOL))
  const b0 = X(EXACT * (1 - TOL))
  const b1 = X(EXACT * (1 + TOL))
  const z1 = X(EXACT * (1 + 3 * TOL))
  const guesses = [900, 1400]
  return (
    <svg class="hf" viewBox="0 0 320 146" role="img" aria-label="48 times 21 is 1,008. An estimate of 900 is inside the 20 percent margin and scores in full; 1,400 is further off and scores about half">
      <text class="hf-text" x="44" y="14" font-size="16">48 × 21</text>
      <polygon class="hf-cell-hi" points={`${z0},${BASE} ${b0},${TOP} ${b1},${TOP} ${z1},${BASE}`} />
      <path class="hf-line-soft hf-dash" d={`M${X(EXACT)} ${TOP - 6} V${BASE}`} />
      <text class="hf-text" x={X(EXACT)} y="32" font-size="13">1,008</text>
      <text class="hf-text-accent" x={b1 + 26} y={TOP - 4} font-size="12">±20%</text>
      <path class="hf-line" d={`M14 ${BASE} H306`} />
      {guesses.map((g) => (
        <g key={g}>
          <path class="hf-line-accent" d={`M${X(g)} ${BASE} V${scoreY(g)}`} />
          <circle class="hf-cell-on" cx={X(g)} cy={scoreY(g)} r="4" />
          <text class="hf-text" x={X(g)} y={BASE + 16} font-size="13">
            {g.toLocaleString('en-US')}
          </text>
        </g>
      ))}
      <path class="hf-ok" d={tick(X(900), BASE + 30)} />
      <text class="hf-text-soft" x={X(1400)} y={BASE + 30} font-size="12">half</text>
    </svg>
  )
}

function Compare() {
  return (
    <svg class="hf" viewBox="0 0 320 96" role="img" aria-label="Which is larger: 38 times 47, which is 1,786, or 2,300? 2,300 is larger">
      <text class="hf-text-soft" x="160" y="10" font-size="12">Which is larger?</text>
      <rect class="hf-cell" x="12" y="24" width="140" height="66" rx="10" />
      <text class="hf-text" x="82" y="48" font-size="19">38 × 47</text>
      <text class="hf-text-soft" x="82" y="72" font-size="12">= 1,786</text>
      <rect class="hf-cell" x="168" y="24" width="140" height="66" rx="10" />
      <rect class="hf-ok" x="168" y="24" width="140" height="66" rx="10" />
      <text class="hf-text" x="238" y="48" font-size="19">2,300</text>
      <text class="hf-text-soft" x="238" y="72" font-size="12">= 2,300</text>
      <path class="hf-ok" d={tick(290, 42)} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Margin, caption: 'Within the margin scores in full; further off scores less, nothing at three times it.' },
  { Figure: Compare, caption: 'Some questions show two quantities. Tap the larger one.' },
]
