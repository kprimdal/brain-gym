import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Fence } from './Fence'

export default defineGame({
  id: 'fence',
  name: 'Fence',
  category: 'spatial',
  kind: 'long',
  description: 'Draw one closed fence along the grid lines so every number counts its sides.',
  howTo: `Draw a single closed loop along the dotted grid lines. It never crosses or touches itself and has no loose ends.

A number in a cell says how many of that cell's four sides the loop uses. Cells without a number can have any count.

Tap an edge to draw a line, tap again to mark it with a cross (no line here), and again to clear it. Drag along edges to draw several at once.

Numbers fade once they have the right count and turn red if they have too many. Check shows wrong marks in red, but each one shown counts as a mistake.

Every puzzle has exactly one solution. Your progress is saved on every move.`,
  howToFigures: figures,
  Component: Fence,
})
