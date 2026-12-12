import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { DigitSpan } from './DigitSpan'

export default defineGame({
  id: 'digit-span',
  name: 'Backwards digits',
  category: 'memory',
  kind: 'drill',
  description: 'Digits flash one at a time. Type them back in reverse order.',
  howTo: `Digits appear one at a time. Hold them in mind.

When they stop, type them in reverse order, last digit first, and tap OK. You can delete before you confirm.

Get one right and the next sequence is one digit longer. Miss, and you get one more try at that length; two misses in a row end the round. Higher levels start longer and show the digits faster.

The score compares your longest span with the level's target, with part credit for how far you got on the next length. Visual only, no sound.`,
  howToFigures: figures,
  Component: DigitSpan,
})
