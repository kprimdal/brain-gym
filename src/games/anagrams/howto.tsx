import type { HowToFigure } from '../../lib/types'

const tick = (x: number, y: number) => `M${x - 7} ${y} l5 5 l9 -10`
const cross = (x: number, y: number) => `M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`

/** Scrambled L A E P N, tapped in the order P L A N E. */
function TapOrder() {
  const tiles = ['L', 'A', 'E', 'P', 'N']
  const order = [2, 3, 5, 1, 4] // tap number of each tile above
  const word = 'PLANE'
  return (
    <svg class="hf" viewBox="0 0 320 124" role="img" aria-label="Tiles L A E P N, tapped in the order P, L, A, N, E, spell PLANE">
      {word.split('').map((c, i) => {
        const x = 75 + i * 36
        return (
          <g key={i}>
            <text class="hf-text" x={x} y="20" font-size="22">
              {c}
            </text>
            <path class="hf-line-soft" d={`M${x - 14} 38 h28`} />
          </g>
        )
      })}
      {tiles.map((c, i) => {
        const x = 44 + i * 48
        return (
          <g key={i}>
            <rect class="hf-cell" x={x} y="66" width="40" height="40" rx="7" />
            <text class="hf-text" x={x + 20} y="86" font-size="20">
              {c}
            </text>
            <circle class="hf-cell-on" cx={x + 38} cy="68" r="9" />
            <text class="hf-text-on" x={x + 38} y="68" font-size="11">
              {order[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Any real word with all the letters counts. */
function AnyWord() {
  const rows = [
    { w: 'PLANE', ok: true },
    { w: 'PANEL', ok: true },
    { w: 'PLEAN', ok: false },
  ]
  return (
    <svg class="hf" viewBox="0 0 320 112" role="img" aria-label="PLANE is right, PANEL is right too, PLEAN is not a word">
      {rows.map((r, j) => {
        const y = 18 + j * 36
        return (
          <g key={r.w}>
            {r.w.split('').map((c, i) => {
              const x = 102 + i * 26
              return (
                <g key={i}>
                  <text class={r.ok ? 'hf-text-ok' : 'hf-text-bad'} x={x} y={y} font-size="18">
                    {c}
                  </text>
                  <path class={r.ok ? 'hf-ok' : 'hf-bad'} d={`M${x - 10} ${y + 14} h20`} />
                </g>
              )
            })}
            <path class={r.ok ? 'hf-ok' : 'hf-bad'} d={r.ok ? tick(248, y + 2) : cross(248, y + 2)} />
          </g>
        )
      })}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: TapOrder, caption: 'Tap the scrambled tiles in order to spell the word.' },
  { Figure: AnyWord, caption: 'Any real word that uses every letter counts.' },
]
