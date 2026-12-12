import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { TargetNumber } from './TargetNumber'

export default defineGame({
  id: 'target-number',
  name: 'Make the number',
  category: 'numbers',
  kind: 'drill',
  description: 'Combine a handful of numbers with + − × ÷ to hit a target.',
  howTo: `Reach the target using the numbers on the board and + − × ÷. Each number can be used once, and you do not have to use them all.

Tap a number, an operation, then a second number. The two are replaced by the result, which you can keep building on. Subtraction and division always take the larger number first, and every result must be a whole number above zero.

Undo steps back one move, Reset starts the target over. Done stops early and scores the closest number on the board.

Every target can be reached exactly. Exact scores in full; a near miss scores part. Each target has its own time limit, and when it runs out the closest number counts.`,
  howToFigures: figures,
  Component: TargetNumber,
})
