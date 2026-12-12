import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Sudoku } from './Sudoku'

export default defineGame({
  id: 'sudoku',
  name: 'Sudoku',
  category: 'logic',
  kind: 'long',
  description: 'The classic 9×9. Levels follow the techniques needed, not just the clue count.',
  howTo: `Fill every row, column and 3×3 box with the digits 1 to 9, each exactly once.

Tap a cell, then a digit. Turn on Notes to pencil in candidates instead. Placing a digit clears it from the notes it rules out.

Undo steps back, erase clears a cell. Check shows wrong digits in red, but every wrong digit shown counts as a mistake.

Every puzzle has one solution and can be solved by reasoning alone. Your progress is saved on every move.`,
  howToFigures: figures,
  Component: Sudoku,
})
