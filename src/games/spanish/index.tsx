import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Spanish } from './Spanish'

export default defineGame({
  id: 'spanish',
  name: 'Everyday Spanish',
  category: 'words',
  kind: 'drill',
  description: 'Spanish for cafés, shops, paperwork and the street, from recognising to typing.',
  howTo: `A word or phrase you meet in daily life in Spain. Pick or type its meaning.

Level 1 shows Spanish and asks for the English. Next comes English to Spanish, and from level 3 you type the Spanish yourself. Accents are optional when typing, and so is the article, but the article's gender must be right: la cuenta, not el cuenta.

Words you get wrong come back next round; words you know well come back less and less often.

Score is the share you got right.`,
  howToFigures: figures,
  Component: Spanish,
})
