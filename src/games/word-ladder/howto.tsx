import type { HowToFigure } from '../../lib/types'

const CW = 28
const CH = 26
const CG = 4

/** One rung: cells like the game's, the changed letter tinted. */
function Rung({ x, y, word, changed, end, sel, cw = CW, cg = CG }: { x: number; y: number; word: string; changed?: number; end?: boolean; sel?: number; cw?: number; cg?: number }) {
  return (
    <g>
      {word.split('').map((c, i) => {
        const cx = x + i * (cw + cg)
        const cls = sel === i ? 'hf-cell-on' : changed === i ? 'hf-cell-hi' : end ? 'hf-cell-soft' : 'hf-cell'
        return (
          <g key={i}>
            <rect class={cls} x={cx} y={y} width={cw} height={CH} rx="5" />
            <text class={sel === i ? 'hf-text-on' : 'hf-text'} x={cx + cw / 2} y={y + CH / 2} font-size="15">
              {c}
            </text>
          </g>
        )
      })}
    </g>
  )
}

/** COLD to WARM in four moves, all in the game's word list. */
function Ladder() {
  const rungs: [string, number | undefined][] = [
    ['COLD', undefined],
    ['CORD', 2],
    ['CARD', 1],
    ['WARD', 0],
    ['WARM', 3],
  ]
  const x = 98
  return (
    <svg class="hf" viewBox="0 0 320 168" role="img" aria-label="A ladder from COLD to WARM: COLD, CORD, CARD, WARD, WARM, one letter changed each step">
      {rungs.map(([w, ch], i) => (
        <Rung key={w} x={x} y={4 + i * 33} word={w} changed={ch} end={i === 0 || i === rungs.length - 1} />
      ))}
      <text class="hf-text-soft" x="256" y={4 + CH / 2} font-size="12">start</text>
      <text class="hf-text-soft" x="256" y={4 + 4 * 33 + CH / 2} font-size="12">end</text>
    </svg>
  )
}

/** Tap a letter of the newest word, then its new letter on the keyboard. */
function Change() {
  const cw = 22
  const cg = 3
  const w = 4 * cw + 3 * cg
  return (
    <svg class="hf" viewBox="0 0 320 70" role="img" aria-label="Tap the O in CORD, then the key A: the new word CARD appears">
      <text class="hf-text-accent" x={8 + cw + cg + cw / 2} y="10" font-size="12">1</text>
      <Rung x={8} y={26} word="CORD" sel={1} cw={cw} cg={cg} />
      <path class="hf-line-soft" d={`M${8 + w + 8} 39 h18 m-6 -5 l6 5 l-6 5`} />
      <text class="hf-text-accent" x="160" y="10" font-size="12">2</text>
      <rect class="hf-cell-soft" x="144" y="22" width="32" height="34" rx="6" />
      <rect class="hf-line-accent" x="144" y="22" width="32" height="34" rx="6" />
      <text class="hf-text" x="160" y="39" font-size="16">A</text>
      <path class="hf-line-soft" d="M186 39 h18 m-6 -5 l6 5 l-6 5" />
      <Rung x={215} y={26} word="CARD" changed={1} cw={cw} cg={cg} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Ladder, caption: 'Each step changes one letter, and every step is a real word.' },
  { Figure: Change, caption: 'Tap the letter to change, then its new letter on the keyboard.' },
]
