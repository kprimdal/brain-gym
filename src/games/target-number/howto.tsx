import type { HowToFigure } from '../../lib/types'

const tick = (x: number, y: number) => `M${x - 7} ${y} l5 5 l9 -10`
const cross = (x: number, y: number) => `M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`

type Tile = { v?: number; kind?: 'sel' | 'built' | 'selbuilt' | 'ok' }

const TILE = 38
const GAP = 6
const LEFT = 28

function Row({ y, tiles, n, step, done }: { y: number; tiles: Tile[]; n: number; step: string; done?: boolean }) {
  return (
    <g>
      <text class="hf-text-soft" x="12" y={y + TILE / 2} font-size="12">
        {n}
      </text>
      {tiles.map((t, i) => {
        const x = LEFT + i * (TILE + GAP)
        if (t.v === undefined) {
          return <rect key={i} class="hf-line-soft hf-dash" x={x + 1} y={y + 1} width={TILE - 2} height={TILE - 2} rx="6" />
        }
        const cls = t.kind === 'sel' || t.kind === 'selbuilt' ? 'hf-cell-hi' : t.kind === 'built' ? 'hf-cell-soft' : 'hf-cell'
        return (
          <g key={i}>
            <rect class={cls} x={x} y={y} width={TILE} height={TILE} rx="6" />
            {t.kind === 'ok' && <rect class="hf-ok" x={x} y={y} width={TILE} height={TILE} rx="6" />}
            <text class="hf-text" x={x + TILE / 2} y={y + TILE / 2} font-size="17">
              {t.v}
            </text>
          </g>
        )
      })}
      <text class={done ? 'hf-text-ok' : 'hf-text'} x="260" y={y + TILE / 2} font-size="14">
        {step}
      </text>
    </g>
  )
}

/** Numbers 3 5 7 2, target 26: 7 × 3 = 21, then 21 + 5 = 26. */
function Merge() {
  return (
    <svg class="hf" viewBox="0 0 320 178" role="img" aria-label="Target 26 from 3, 5, 7 and 2. Tap 3, times, 7: they become 21. Tap 21, plus, 5: they become 26">
      <text class="hf-text-soft" x="160" y="10" font-size="12">Target</text>
      <text class="hf-text-accent" x="160" y="30" font-size="22">26</text>
      <Row y={46} n={1} tiles={[{ v: 3, kind: 'sel' }, { v: 5 }, { v: 7, kind: 'sel' }, { v: 2 }]} step="7 × 3 = 21" />
      <Row y={90} n={2} tiles={[{}, { v: 5, kind: 'sel' }, { v: 21, kind: 'selbuilt' }, { v: 2 }]} step="21 + 5 = 26" />
      <Row y={134} n={3} tiles={[{}, { v: 26, kind: 'ok' }, {}, { v: 2 }]} step="Exact" done />
    </svg>
  )
}

/** Results must be whole numbers above zero. */
function Whole() {
  const items = [
    { x: 56, text: '8 ÷ 2 = 4', ok: true },
    { x: 160, text: '7 ÷ 2', ok: false },
    { x: 264, text: '5 − 5', ok: false },
  ]
  return (
    <svg class="hf" viewBox="0 0 320 60" role="img" aria-label="8 divided by 2 is 4, allowed. 7 divided by 2 is not whole, not allowed. 5 minus 5 is zero, not allowed">
      {items.map((it) => (
        <g key={it.x}>
          <text class={it.ok ? 'hf-text' : 'hf-text-soft'} x={it.x} y="16" font-size="17">
            {it.text}
          </text>
          <path class={it.ok ? 'hf-ok' : 'hf-bad'} d={it.ok ? tick(it.x, 44) : cross(it.x, 44)} />
        </g>
      ))}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Merge, caption: 'Tap a number, an operation, then another number. The two become the result.' },
  { Figure: Whole, caption: 'Every result must be a whole number above zero.' },
]
