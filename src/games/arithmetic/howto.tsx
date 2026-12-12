import type { HowToFigure } from '../../lib/types'

const tick = (x: number, y: number) => `M${x - 7} ${y} l5 5 l9 -10`
const cross = (x: number, y: number) => `M${x - 5} ${y - 5} l10 10 M${x + 5} ${y - 5} l-10 10`

/** 12 + 3 × 5: the multiplication is worked first, then the addition. */
function Order() {
  return (
    <svg class="hf" viewBox="0 0 320 96" role="img" aria-label="12 plus 3 times 5: 3 times 5 is 15 first, then 12 plus 15 is 27">
      <text class="hf-text" x="92" y="20" font-size="22">12</text>
      <text class="hf-text-soft" x="124" y="20" font-size="22">+</text>
      <text class="hf-text" x="152" y="20" font-size="22">3</text>
      <text class="hf-text-accent" x="176" y="20" font-size="22">×</text>
      <text class="hf-text" x="200" y="20" font-size="22">5</text>
      <path class="hf-line-accent" d="M140 38 v6 h72 v-6" />
      <text class="hf-text-accent" x="236" y="46" font-size="12">first</text>
      <text class="hf-text" x="92" y="74" font-size="22">12</text>
      <text class="hf-text-soft" x="124" y="74" font-size="22">+</text>
      <text class="hf-text-accent" x="176" y="74" font-size="22">15</text>
      <text class="hf-text-soft" x="222" y="74" font-size="22">=</text>
      <text class="hf-text-ok" x="256" y="74" font-size="22">27</text>
    </svg>
  )
}

/** The answer is judged as soon as it has as many digits as the right answer. */
function AutoCheck() {
  return (
    <svg class="hf" viewBox="0 0 320 112" role="img" aria-label="7 times 6. Typing 4 waits; typing 42 is right at once; typing 48 is wrong and shows 42">
      <text class="hf-text" x="160" y="16" font-size="20">7 × 6</text>
      <text class="hf-text" x="56" y="56" font-size="22">4</text>
      <path class="hf-line-soft" d="M30 72 h52" />
      <path class="hf-line-soft" d="M92 56 h22 m-6 -5 l6 5 l-6 5" />
      <text class="hf-text-ok" x="148" y="56" font-size="22">42</text>
      <path class="hf-ok" d="M122 72 h52" />
      <path class="hf-ok" d={tick(148, 92)} />
      <path class="hf-line-soft hf-dash" d="M210 40 v62" />
      <text class="hf-text-bad" x="264" y="56" font-size="22">48</text>
      <path class="hf-bad" d="M238 72 h52" />
      <text class="hf-text-soft" x="256" y="94" font-size="13">= 42</text>
      <path class="hf-bad" d={cross(228, 94)} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Order, caption: 'In a chain, × and ÷ come before + and −.' },
  { Figure: AutoCheck, caption: 'No Enter key: the answer is checked when its last digit is typed.' },
]
