import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Estimation } from './Estimation'

export default defineGame({
  id: 'estimation',
  name: 'Ballpark',
  category: 'numbers',
  kind: 'drill',
  description: 'Twelve quick estimates: awkward products, quotients, percentages and sums.',
  howTo: `Twelve questions, each with a few seconds on the clock. That is too little time to work out the exact answer, so round, simplify and estimate.

Type your estimate and tap Submit. The 000 key saves typing on big numbers. If time runs out, whatever you have typed counts.

An estimate within the level's margin scores in full; the margin is shown at the top. Further off scores less, down to nothing at three times the margin.`,
  howToFigures: figures,
  Component: Estimation,
})
