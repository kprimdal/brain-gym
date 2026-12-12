import { makeLexicon, type Lexicon } from './engine'

let pending: Promise<Lexicon> | null = null

/** Loads the bundled word data on first use (its own chunk, so it does not slow the app shell). */
export function loadLexicon(): Promise<Lexicon> {
  pending ??= import('./data/english').then((m) => ({ ...makeLexicon(m.TIERS), notice: m.NOTICE }))
  pending.catch(() => (pending = null))
  return pending
}
