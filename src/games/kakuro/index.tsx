import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Kakuro } from './Kakuro'

export default defineGame({
  id: 'kakuro',
  name: 'Cross Sums',
  category: 'logic',
  kind: 'long',
  description: 'A crossword of numbers: fill runs of cells so they add up to their clues.',
  howTo: `Put a digit from 1 to 9 in every white cell.

A grey clue cell gives the sum of the run that starts next to it: the number above the line is for the run to the right, the one below for the run going down. Digits never repeat inside a run.

Tap a cell, then a digit. The line above the grid shows the selected cell's runs and what is left of their sums. Notes pencil in candidates; Check shows wrong digits, and each one shown counts as a mistake. Repeated digits in a run turn red on their own.

Small and large sums have few ways to be made, so start there. Grids grow with the level. Every puzzle has one solution; progress is saved on every move.`,
  howToFigures: figures,
  Component: Kakuro,
})
