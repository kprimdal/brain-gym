import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { WordLadder } from './WordLadder'

export default defineGame({
  id: 'word-ladder',
  name: 'Word ladder',
  category: 'words',
  kind: 'long',
  description: 'Turn one word into another, one letter at a time. Three ladders.',
  howTo: `Get from the top word to the bottom word. Each move changes one letter, and every step must be a real English word.

Tap the letter you want to change, then tap its new letter. Undo takes back the last step.

Par is the shortest possible number of moves. Matching par scores full marks; extra moves, hints and words that are not in the list cost a little. Show gives up the ladder and shows a shortest one.

Three ladders per puzzle. Higher levels use longer words and longer ladders.`,
  howToFigures: figures,
  Component: WordLadder,
})
