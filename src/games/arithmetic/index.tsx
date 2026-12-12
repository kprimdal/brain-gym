import { defineGame } from '../../lib/registry'
import { figures } from './howto'
import { Sprint } from './Sprint'

export default defineGame({
  id: 'arithmetic',
  name: 'Arithmetic sprint',
  category: 'numbers',
  kind: 'drill',
  description: '90 seconds of mental arithmetic, from simple sums to mixed chains.',
  howTo: `Solve as many problems as you can in 90 seconds.

Type the answer on the keypad. It is checked as soon as you have typed as many digits as the answer has, so take care with each digit.

Chains follow the usual order: × and ÷ before + and −. All answers are whole numbers, never negative.

The score weighs how many you got right against a target for the level, and your accuracy.`,
  howToFigures: figures,
  Component: Sprint,
})
