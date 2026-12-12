import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { TurnFlip } from './TurnFlip'

export default defineGame({
  id: 'turn-flip',
  name: 'Turn or flip',
  category: 'spatial',
  kind: 'drill',
  description: 'Two figures side by side: the same one turned, or its mirror image?',
  howTo: `Two figures appear. The right one is the left one turned around, or it is the mirror image of the left one, turned.

Tap Same if you could turn the left figure until it matches. Tap Mirror if you would have to flip it over.

90 seconds. Early levels use flat shapes; later levels use figures built from cubes that turn in space.

The score counts right answers minus wrong ones against a target for the level, so guessing does not help. On a keyboard, S and M (or the arrow keys) also work.`,
  howToFigures: figures,
  Component: TurnFlip,
})
