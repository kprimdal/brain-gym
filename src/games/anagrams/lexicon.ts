import { makeLexicon, type AnagramLexicon } from './generator'

let pending: Promise<AnagramLexicon> | null = null

/** Loads the bundled word data on first use (its own chunk, so it does not slow the app shell). */
export function loadLexicon(): Promise<AnagramLexicon> {
  pending ??= import('./data/english').then((m) => ({ ...makeLexicon(m.TIERS), notice: m.NOTICE }))
  pending.catch(() => (pending = null))
  return pending
}
