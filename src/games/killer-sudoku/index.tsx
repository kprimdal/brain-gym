import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Killer } from './Killer'

export default defineGame({
  id: 'killer-sudoku',
  name: 'Cage Sums',
  category: 'logic',
  kind: 'long',
  description: 'Sudoku with almost no digits: dashed cages tell you what their cells add up to.',
  howTo: `Fill every row, column and 3×3 box with the digits 1 to 9, each exactly once.

Dashed outlines mark cages. The small number in a cage's corner is the sum of its cells, and a digit never repeats inside a cage.

Tap a cell, then a digit. Notes pencil in candidates; Check shows wrong digits, and each one shown counts as a mistake. The line above the grid shows the selected cage's sum and what is left of it.

A row, column or box always adds up to 45. That helps more than it sounds. Every puzzle has one solution. Progress is saved on every move.`,
  howToFigures: figures,
  Component: Killer,
})
