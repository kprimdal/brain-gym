import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Snug } from './Snug'

export default defineGame({
  id: 'snug',
  name: 'Snug',
  category: 'spatial',
  kind: 'long',
  description: 'Fit every piece into the square so no gap is left.',
  howTo: `Fill the board exactly with all the pieces in the tray. Every piece is used once and nothing overlaps.

Drag a piece onto the board; it snaps to the grid. On a phone the piece floats above your finger so you can see where it lands.

Tap a piece to turn it a quarter. Hold it to flip it over, or use the Turn and Flip buttons for the piece you last touched.

Drag a placed piece to move it, or drag it off the board to put it back. Bigger levels have more pieces on a bigger board. Your progress is saved on every move.`,
  howToFigures: figures,
  Component: Snug,
})
