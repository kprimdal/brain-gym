import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { NBack } from './NBack'

export default defineGame({
  id: 'nback',
  name: 'N-back',
  category: 'memory',
  kind: 'drill',
  description: 'Hold a moving sequence in mind: does the square match n steps back?',
  howTo: `A square lights up in a 3×3 grid, one step at a time.

Tap Match when the square is in the same place as it was n steps earlier. At level 1 that is the step just before; at level 2, two steps back, and so on. Higher levels are deeper or faster.

About a third of the steps are matches. Correct matches score, taps on non-matches cost the same amount. No sound, visual only.

On a keyboard, the space bar also works.`,
  howToFigures: figures,
  Component: NBack,
})
