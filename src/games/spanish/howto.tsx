import type { HowToFigure } from '../../lib/types'

const tick = (x: number, y: number) => `M${x - 7} ${y} l5 5 l9 -10`
const cross = (x: number, y: number) => `M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`

const COL = 98
const colX = (i: number) => 9 + i * (COL + 6)

function Option({ x, y, text, right }: { x: number; y: number; text: string; right?: boolean }) {
  return (
    <g>
      <rect class="hf-cell" x={x} y={y} width={COL} height="24" rx="5" />
      {right && <rect class="hf-ok" x={x} y={y} width={COL} height="24" rx="5" />}
      <text class="hf-text" x={x + COL / 2} y={y + 12} font-size="12">
        {text}
      </text>
    </g>
  )
}

/** Level 1 Spanish to English, level 2 English to Spanish, level 3 on typed. */
function Kinds() {
  const cols = [
    { label: 'Level 1', prompt: 'la cuenta', opts: ['the bill', 'the table'] },
    { label: 'Level 2', prompt: 'the bill', opts: ['la cuenta', 'la mesa'] },
    { label: 'Level 3+', prompt: 'the bill', typed: 'la cuenta' },
  ]
  return (
    <svg class="hf" viewBox="0 0 320 120" role="img" aria-label="Level 1: la cuenta, pick the bill. Level 2: the bill, pick la cuenta. Level 3 and up: the bill, type la cuenta">
      {cols.map((c, i) => {
        const x = colX(i)
        return (
          <g key={c.label}>
            <text class="hf-text-soft" x={x + COL / 2} y="9" font-size="11">
              {c.label}
            </text>
            <text class="hf-text" x={x + COL / 2} y="32" font-size="14">
              {c.prompt}
            </text>
            {c.opts ? (
              <>
                <Option x={x} y={54} text={c.opts[0]} right />
                <Option x={x} y={84} text={c.opts[1]} />
              </>
            ) : (
              <>
                <rect class="hf-cell" x={x} y="54" width={COL} height="30" rx="5" />
                <rect class="hf-line-accent" x={x} y="54" width={COL} height="30" rx="5" />
                <text class="hf-text" x={x + COL / 2} y="69" font-size="13">
                  {c.typed}
                </text>
                <text class="hf-text-soft" x={x + COL / 2} y="102" font-size="11">
                  typed
                </text>
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** Typing: the article may be left out, but a wrong one is wrong. */
function Article() {
  const items = [
    { t: 'la cuenta', ok: true },
    { t: 'cuenta', ok: true },
    { t: 'el cuenta', ok: false },
  ]
  return (
    <svg class="hf" viewBox="0 0 320 84" role="img" aria-label="The bill: la cuenta is right, cuenta without the article is right, el cuenta is wrong">
      <text class="hf-text-soft" x="160" y="9" font-size="12">the bill</text>
      {items.map((it, i) => {
        const x = colX(i)
        return (
          <g key={it.t}>
            <rect class={it.ok ? 'hf-cell' : 'hf-cell-bad'} x={x} y="24" width={COL} height="30" rx="5" />
            {it.ok && <rect class="hf-ok" x={x} y="24" width={COL} height="30" rx="5" />}
            <text class={it.ok ? 'hf-text' : 'hf-text-bad'} x={x + COL / 2} y="39" font-size="14">
              {it.t}
            </text>
            <path class={it.ok ? 'hf-ok' : 'hf-bad'} d={it.ok ? tick(x + COL / 2, 70) : cross(x + COL / 2, 70)} />
          </g>
        )
      })}
    </svg>
  )
}

/**
 * Leitner boxes as in model.ts: a miss returns next round; a right answer moves
 * the word up a box and doubles the wait (1, 2, 4 rounds).
 * Missed word: wrong in round 1, back in 2, right, back in 4.
 * Known word: right in round 1, back in 3, right, back in 7.
 */
function Spacing() {
  const rx = (r: number) => 66 + (r - 1) * 40
  const rows = [
    { y: 44, marks: [[1, false], [2, true], [4, true]] as [number, boolean][] },
    { y: 80, marks: [[1, true], [3, true], [7, true]] as [number, boolean][] },
  ]
  return (
    <svg class="hf" viewBox="0 0 320 100" role="img" aria-label="Rounds 1 to 7. A word missed in round 1 comes back in round 2, then round 4. A word known in round 1 comes back in round 3, then round 7">
      <text class="hf-text-soft" x="22" y="12" font-size="11">round</text>
      {[1, 2, 3, 4, 5, 6, 7].map((r) => (
        <text key={r} class="hf-text-soft" x={rx(r)} y="12" font-size="12">
          {r}
        </text>
      ))}
      {rows.map((row) => (
        <g key={row.y}>
          <path class="hf-line-soft hf-dash" d={`M${rx(1)} ${row.y} H${rx(7)}`} />
          {row.marks.map(([r, ok]) => (
            <g key={r}>
              <rect class={ok ? 'hf-cell' : 'hf-cell-bad'} x={rx(r) - 13} y={row.y - 13} width="26" height="26" rx="5" />
              <path class={ok ? 'hf-ok' : 'hf-bad'} d={ok ? tick(rx(r), row.y) : cross(rx(r), row.y)} />
            </g>
          ))}
        </g>
      ))}
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Kinds, caption: 'Level 1 asks for the English, level 2 adds the Spanish, and level 3 adds typing.' },
  { Figure: Article, caption: 'Typing, the article can be left out, but el cuenta for la cuenta is wrong.' },
  { Figure: Spacing, caption: 'A missed word comes back next round; a word you know waits longer each time.' },
]
