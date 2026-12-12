import { CATEGORIES, type Category, type GameKind, type GameModule } from './types'

/**
 * Game discovery. Every folder `src/games/<id>/` with an `index.ts` or
 * `index.tsx` whose default export is a GameModule is picked up at build time.
 * Nothing else needs editing to add a game.
 */

/** Identity helper so a game file gets type checking: `export default defineGame({ ... })`. */
export function defineGame(game: GameModule): GameModule {
  return game
}

type ModuleMap = Record<string, { default?: unknown }>

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Validates and sorts discovered modules. Exported for tests; the app uses `GAMES`. */
export function buildRegistry(modules: ModuleMap): GameModule[] {
  const games: GameModule[] = []
  const seen = new Set<string>()
  for (const [path, mod] of Object.entries(modules)) {
    const folder = path.match(/games\/([^/]+)\/index\.tsx?$/)?.[1]
    const game = mod.default as GameModule | undefined
    const problem = validate(game, folder)
    if (problem) {
      console.error(`[games] skipped ${path}: ${problem}`)
      continue
    }
    if (seen.has(game!.id)) {
      console.error(`[games] skipped ${path}: duplicate id "${game!.id}"`)
      continue
    }
    seen.add(game!.id)
    games.push(game!)
  }
  return games.sort(
    (a, b) =>
      CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
      (a.kind === b.kind ? 0 : a.kind === 'long' ? -1 : 1) ||
      a.name.localeCompare(b.name),
  )
}

function validate(game: GameModule | undefined, folder: string | undefined): string | null {
  if (!game || typeof game !== 'object') return 'no default export'
  if (!ID_RE.test(game.id ?? '')) return `invalid id "${game.id}"`
  if (folder !== game.id) return `id "${game.id}" must match folder "${folder}"`
  if (!game.name) return 'missing name'
  if (!CATEGORIES.includes(game.category)) return `unknown category "${game.category}"`
  if (game.kind !== 'long' && game.kind !== 'drill') return `unknown kind "${game.kind}"`
  if (typeof game.Component !== 'function') return 'Component is not a component'
  if (!game.description || !game.howTo) return 'missing description or howTo'
  return null
}

const discovered = import.meta.glob<{ default: GameModule }>('../games/*/index.{ts,tsx}', {
  eager: true,
})

export const GAMES: readonly GameModule[] = buildRegistry(discovered)

export function getGame(id: string): GameModule | undefined {
  return GAMES.find((g) => g.id === id)
}

export function gamesBy(filter: { category?: Category; kind?: GameKind }): GameModule[] {
  return GAMES.filter(
    (g) => (!filter.category || g.category === filter.category) && (!filter.kind || g.kind === filter.kind),
  )
}
