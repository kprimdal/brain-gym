import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Futoshiki } from './Futoshiki'

export default defineGame({
  id: 'futoshiki',
  name: 'More or Less',
  category: 'logic',
  kind: 'drill',
  description: 'A small number square where arrows between cells say which is bigger.',
  howTo: `Fill the grid so each row and each column holds every digit from 1 up to the grid size, once.

An arrow between two cells points at the smaller one, like < and >. A few digits may be given.

Tap a cell, then a digit. Notes pencil in candidates. A digit that repeats in a line or breaks an arrow turns red, and counts against you once.

Grids grow from 4×4 to 7×7. Every puzzle has one solution you can reach by reasoning; quicker solves score higher.`,
  howToFigures: figures,
  Component: Futoshiki,
})
