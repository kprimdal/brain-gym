import type { HowToFigure } from '../../lib/types'

const S = 40

/** A grey clue cell split by its diagonal: across sum top right, down sum bottom left. */
function Clue({ x, y, ac, dn }: { x: number; y: number; ac?: number; dn?: number }) {
  return (
    <g>
      <rect class="hf-cell-soft" x={x} y={y} width={S} height={S} />
      <path class="hf-line-soft" d={`M${x} ${y}L${x + S} ${y + S}`} />
      {ac ? (
        <text class="hf-text-soft" x={x + S - 11} y={y + 11} font-size="12">
          {ac}
        </text>
      ) : null}
      {dn ? (
        <text class="hf-text-soft" x={x + 11} y={y + S - 10} font-size="12">
          {dn}
        </text>
      ) : null}
    </g>
  )
}

function Cell({ x, y, d, cls = 'hf-cell', tcls = 'hf-text-accent' }: { x: number; y: number; d: number; cls?: string; tcls?: string }) {
  return (
    <g>
      <rect class={cls} x={x} y={y} width={S} height={S} />
      <text class={tcls} x={x + S / 2} y={y + S / 2 + 1} font-size="18">
        {d}
      </text>
    </g>
  )
}

function Tick({ x, y }: { x: number; y: number }) {
  return <path class="hf-ok" d={`M${x - 8} ${y}l5.5 6l10.5 -12`} />
}
function Cross({ x, y }: { x: number; y: number }) {
  return <path class="hf-bad" d={`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`} />
}

/** One clue cell: 8 above the line for the run to the right (5 + 3), 11 below it for the run down (2 + 9). */
function TwoRuns() {
  const x = 30
  const y = 4
  return (
    <svg class="hf" viewBox="0 0 320 128" role="img" aria-label="A clue cell with 8 above its diagonal and 11 below it. The run to the right holds 5 and 3, making 8. The run going down holds 2 and 9, making 11">
      <Clue x={x} y={y} ac={8} dn={11} />
      <Cell x={x + S} y={y} d={5} />
      <Cell x={x + 2 * S} y={y} d={3} />
      <Cell x={x} y={y + S} d={2} />
      <Cell x={x} y={y + 2 * S} d={9} />
      <rect class="hf-frame" x={x} y={y} width={3 * S} height={S} />
      <rect class="hf-frame" x={x} y={y} width={S} height={3 * S} />
      {/* The two sums written out, each beside its run. */}
      <text class="hf-text" x={232} y={y + S / 2 + 1} font-size="16">
        5 + 3 = 8
      </text>
      <text class="hf-text" x={132} y={y + 2 * S + 1} font-size="16">
        2 + 9 = 11
      </text>
    </svg>
  )
}

/** A run of two with sum 4: 1 and 3 is right; 2 and 2 repeats, so it is wrong. */
function NoRepeat() {
  const y = 4
  return (
    <svg class="hf" viewBox="0 0 320 48" role="img" aria-label="Two runs with the clue 4. 1 and 3 is right. 2 and 2 is wrong because a digit repeats in the run">
      <Clue x={12} y={y} ac={4} />
      <Cell x={12 + S} y={y} d={1} />
      <Cell x={12 + 2 * S} y={y} d={3} />
      <Tick x={148} y={y + S / 2} />
      <Clue x={172} y={y} ac={4} />
      <Cell x={172 + S} y={y} d={2} cls="hf-cell-bad" tcls="hf-text-bad" />
      <Cell x={172 + 2 * S} y={y} d={2} cls="hf-cell-bad" tcls="hf-text-bad" />
      <Cross x={304} y={y + S / 2} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: TwoRuns, caption: 'Above the line: the sum of the run to the right. Below it: the run going down.' },
  { Figure: NoRepeat, caption: 'Both add up to 4, but a digit may not repeat inside a run.' },
]
