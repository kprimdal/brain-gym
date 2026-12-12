import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Anagrams } from './Anagrams'

export default defineGame({
  id: 'anagrams',
  name: 'Anagrams',
  category: 'words',
  kind: 'drill',
  description: 'Two minutes of unscrambling words, from four letters to eight.',
  howTo: `Tap the letters in order to spell an English word that uses all of them. Any real word counts, not only the one we had in mind.

Shuffle moves the tiles around, which often shakes the answer loose. Skip shows the word and moves on.

You have two minutes. The score weighs how many you solve against a target for the level, and skips count against you. Higher levels bring longer and less common words.`,
  howToFigures: figures,
  Component: Anagrams,
})
