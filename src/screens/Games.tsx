import { useState } from 'preact/hooks'
import { useAppState } from '../lib/hooks'
import { currentLevel, runKey } from '../lib/progress'
import { GAMES } from '../lib/registry'
import { randomSeed } from '../lib/rng'
import { CATEGORIES, CATEGORY_LABEL, LEVELS } from '../lib/types'
import { Button } from '../ui/Button'

export function Games() {
  const state = useAppState()
  const [open, setOpen] = useState<string | null>(null)
  const [picked, setPicked] = useState<Record<string, number>>({})

  return (
    <div class="games">
      <header class="screen-head">
        <p class="eyebrow">Free play</p>
        <h1>Games</h1>
      </header>
      {CATEGORIES.map((cat) => {
        const games = GAMES.filter((g) => g.category === cat)
        if (games.length === 0) return null
        return (
          <section key={cat} class="cat-section" data-cat={cat}>
            <h2 class="cat-title">
              <span class="cat-dot" /> {CATEGORY_LABEL[cat]}
            </h2>
            <ul class="game-list">
              {games.map((g) => {
                const cur = currentLevel(g.id, state)
                const level = picked[g.id] ?? cur
                const saved = state.inProgress[runKey({ mode: 'free', gameId: g.id })]
                const isOpen = open === g.id
                return (
                  <li key={g.id} class={isOpen ? 'card game-item is-open' : 'card game-item'} data-testid={`game-${g.id}`}>
                    <button type="button" class="game-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : g.id)}>
                      <span class="game-name">{g.name}</span>
                      <span class="game-kind">{g.kind === 'long' ? 'Puzzle' : 'Drill'} · level {cur}</span>
                      <span class="game-desc">{g.description}</span>
                    </button>
                    {isOpen && (
                      <div class="game-start">
                        <div class="levels" role="radiogroup" aria-label="Level">
                          {LEVELS.map((l) => (
                            <button
                              key={l}
                              type="button"
                              role="radio"
                              aria-checked={l === level}
                              class={l === level ? 'level is-picked' : 'level'}
                              onClick={() => setPicked({ ...picked, [g.id]: l })}
                            >
                              {l}
                              {l === cur && <span class="level-cur" aria-label="current level" />}
                            </button>
                          ))}
                        </div>
                        <Button variant="primary" block onClick={() => (location.hash = `#/play/free/${g.id}?level=${level}&seed=${randomSeed()}`)}>
                          Start level {level}
                        </Button>
                        {saved && (
                          <Button block onClick={() => (location.hash = `#/play/free/${g.id}?resume=1`)}>
                            Resume saved level {saved.level} game
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
