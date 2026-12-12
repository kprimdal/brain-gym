import { useMemo } from 'preact/hooks'
import { dayKey } from '../lib/dates'
import { useAppState } from '../lib/hooks'
import { currentLevel } from '../lib/progress'
import { GAMES } from '../lib/registry'
import { daysPlayed, minutesByCategory } from '../lib/stats'
import { CATEGORIES, CATEGORY_LABEL } from '../lib/types'

export function Stats() {
  const state = useAppState()
  const today = useMemo(() => dayKey(), [])
  const m7 = minutesByCategory(state.results, today, 7)
  const m30 = minutesByCategory(state.results, today, 30)
  const max = Math.max(1, ...CATEGORIES.map((c) => m30[c]))
  const fmt = (n: number) => (n > 0 && n < 1 ? '<1' : String(Math.round(n)))

  return (
    <div class="stats">
      <header class="screen-head">
        <p class="eyebrow">Progress</p>
        <h1>Stats</h1>
      </header>

      <section class="card stat-days">
        <div>
          <span class="big" data-testid="days-total">{daysPlayed(state.results)}</span>
          <span class="muted">{daysPlayed(state.results) === 1 ? 'day' : 'days'} played</span>
        </div>
        <div>
          <span class="big">{daysPlayed(state.results, today, 30)}</span>
          <span class="muted">in the last 30</span>
        </div>
      </section>

      <section class="card">
        <h2 class="card-title">Minutes by category</h2>
        <table class="stat-table">
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" class="num">7 days</th>
              <th scope="col" class="num">30 days</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c) => (
              <tr key={c} data-cat={c}>
                <th scope="row">
                  <span class="stat-cat">
                    <span class="cat-dot" /> {CATEGORY_LABEL[c]}
                    <span class="bar" style={{ width: `${(m30[c] / max) * 100}%` }} aria-hidden="true" />
                  </span>
                </th>
                <td class="num">{fmt(m7[c])}</td>
                <td class="num">{fmt(m30[c])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section class="card">
        <h2 class="card-title">Levels</h2>
        <ul class="level-list">
          {GAMES.map((g) => (
            <li key={g.id} data-cat={g.category}>
              <span class="cat-dot" />
              <span class="level-game">{g.name}</span>
              <span class="level-pips" aria-label={`Level ${currentLevel(g.id, state)} of 5`}>
                {[1, 2, 3, 4, 5].map((l) => (
                  <span key={l} class={l <= currentLevel(g.id, state) ? 'pip is-on' : 'pip'} />
                ))}
              </span>
              <span class="level-num">{currentLevel(g.id, state)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
