import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { SequenceRecall } from './SequenceRecall'

export default defineGame({
  id: 'sequence-recall',
  name: 'Light trail',
  category: 'memory',
  kind: 'drill',
  description: 'Squares light up one by one. Tap them back in the same order.',
  howTo: `Watch the grid. Squares light up one after another, each square at most once.

When it says Your turn, tap the squares in the order they lit.

Get one right and the next trail is one longer. Miss, and you get one more try at that length; two misses in a row end the round. The grid gets bigger as the trails grow at some levels.

The score compares your longest trail with the level's target, with part credit for how far you got on the next length.`,
  howToFigures: figures,
  Component: SequenceRecall,
})
