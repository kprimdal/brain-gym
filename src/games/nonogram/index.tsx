import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Nonogram } from './Nonogram'

export default defineGame({
  id: 'nonogram',
  name: 'Picture Logic',
  category: 'logic',
  kind: 'long',
  description: 'Shade cells so every row and column matches its number clues, and a picture appears.',
  howTo: `The numbers beside each row and above each column are the lengths of its runs of shaded cells, in order, with at least one blank cell between runs.

In Fill mode, tap a cell to shade it, or drag along a row or column to shade several. In Cross mode you mark cells you know are blank. Starting a drag on a cell that is already shaded (or crossed) clears instead.

A clue turns grey when its line matches. Check shows wrong cells, and each one shown counts as a mistake. On the big grids, Zoom shows part of the picture at a time; tap the small map to move around.

Every puzzle has one solution, and up to level 4 you never need to guess. Progress is saved after every stroke.`,
  howToFigures: figures,
  Component: Nonogram,
})
