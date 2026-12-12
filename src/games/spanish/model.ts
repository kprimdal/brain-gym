import type { Rng } from '../../lib/rng'
import type { Level } from '../../lib/types'

export type Topic =
  | 'basics'
  | 'cafe'
  | 'restaurant'
  | 'food'
  | 'shop'
  | 'services'
  | 'admin'
  | 'home'
  | 'school'
  | 'numbers'
  | 'time'
  | 'directions'
  | 'transport'
  | 'health'
  | 'people'
  | 'verbs'
  | 'weather'

export const TOPIC_LABEL: Record<Topic, string> = {
  basics: 'Basics',
  cafe: 'Café',
  restaurant: 'Restaurant',
  food: 'Food',
  shop: 'Shops',
  services: 'Services',
  admin: 'Paperwork',
  home: 'Home',
  school: 'School',
  numbers: 'Numbers',
  time: 'Time',
  directions: 'Directions',
  transport: 'Transport',
  health: 'Health',
  people: 'People',
  verbs: 'Verbs',
  weather: 'Weather',
}

export interface Entry {
  /** Stable id: the main Spanish form. */
  id: string
  es: string
  /** Other accepted Spanish answers. */
  alt: string[]
  en: string
  topic: Topic
  level: Level
}

export function parseDeck(text: string): Entry[] {
  const out: Entry[] = []
  let topic: Topic | null = null
  let level: Level = 1
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('@')) {
      const [t, l] = line.slice(1).split(/\s+/)
      if (!(t in TOPIC_LABEL)) throw new Error(`spanish deck: unknown topic ${t}`)
      topic = t as Topic
      level = Number(l) as Level
      continue
    }
    const at = line.indexOf(' = ')
    if (at < 0 || !topic) throw new Error(`spanish deck: bad line ${line}`)
    const [es, ...alt] = line.slice(0, at).split(' / ').map((x) => x.trim())
    out.push({ id: es, es, alt, en: line.slice(at + 3).trim(), topic, level })
  }
  return out
}

// ---------- answer checking ----------

const ARTICLES: Record<string, string> = { el: 'm', un: 'm', la: 'f', una: 'f', los: 'mp', unos: 'mp', las: 'fp', unas: 'fp' }

/** Lowercase, no accents (ñ counts as n), no punctuation, single spaces. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;:"'«»…()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lowercase and punctuation-free but with accents kept, to tell a perfect answer from an accent-free one. */
function plain(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[¿?¡!.,;:"'«»…()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitArticle(s: string): { art: string | null; rest: string } {
  const m = /^(el|la|los|las|un|una|unos|unas) (.+)$/.exec(s)
  return m ? { art: m[1], rest: m[2] } : { art: null, rest: s }
}

export type Verdict =
  | { ok: true; note: null | 'accents' | 'article' | 'other-form' }
  | { ok: false; note: null | 'article' }

/**
 * Typed answer check. Accepted: any listed form, with or without accents;
 * a noun without its article; another article of the same gender and number
 * ("una" for "la"). A noun with the wrong gender's article is wrong.
 */
export function checkTyped(entry: Entry, input: string): Verdict {
  const given = fold(input)
  if (!given) return { ok: false, note: null }
  const forms = [entry.es, ...entry.alt]
  let wrongArticle = false
  for (const form of forms) {
    const want = fold(form)
    if (given === want) {
      const perfect = plain(input) === plain(form)
      return { ok: true, note: perfect ? (form === entry.es ? null : 'other-form') : 'accents' }
    }
    const w = splitArticle(want)
    if (!w.art) continue
    const g = splitArticle(given)
    if (!g.art && g.rest === w.rest) return { ok: true, note: 'article' }
    if (g.art && g.rest === w.rest) {
      if (ARTICLES[g.art] === ARTICLES[w.art]) return { ok: true, note: 'other-form' }
      wrongArticle = true
    }
  }
  return { ok: false, note: wrongArticle ? 'article' : null }
}

// ---------- Leitner boxes ----------

/** Rounds to wait before a card in box n is due again. Box 1 = answered wrong last time. */
export const INTERVAL = [0, 1, 2, 4, 8, 16] as const
export const MAX_BOX = 5

export interface Card {
  box: number
  /** Round number when last answered. */
  last: number
}

export interface Store {
  v: 1
  /** Rounds started so far. */
  round: number
  cards: Record<string, Card>
}

export function emptyStore(): Store {
  return { v: 1, round: 0, cards: {} }
}

export function asStore(x: unknown): Store {
  const s = x as Store
  if (s && typeof s === 'object' && s.v === 1 && typeof s.round === 'number' && s.cards && typeof s.cards === 'object') return s
  return emptyStore()
}

export function isDue(card: Card, round: number): boolean {
  return round - card.last >= INTERVAL[Math.min(MAX_BOX, Math.max(1, card.box))]
}

/** Right moves a card up a box, wrong sends it back to box 1. Returns a new store. */
export function record(store: Store, id: string, ok: boolean): Store {
  const prev = store.cards[id]
  const box = ok ? Math.min(MAX_BOX, (prev?.box ?? 1) + 1) : 1
  return { ...store, cards: { ...store.cards, [id]: { box, last: store.round } } }
}

// ---------- rounds ----------

export type QuestionKind = 'es-en' | 'en-es' | 'type'

export interface Question {
  id: string
  kind: QuestionKind
  /** Multiple choice only: the options, one of which is right. */
  options?: string[]
  answer?: number
}

export interface LevelSpec {
  count: number
  /** Probability weights for es-en, en-es and typed questions. */
  mix: [number, number, number]
}

export const LEVELS: Record<Level, LevelSpec> = {
  1: { count: 15, mix: [1, 0, 0] },
  2: { count: 15, mix: [0.5, 0.5, 0] },
  3: { count: 15, mix: [0.2, 0.45, 0.35] },
  4: { count: 12, mix: [0, 0.35, 0.65] },
  5: { count: 12, mix: [0, 0, 1] },
}

const isNounish = (es: string) => /^(el|la|los|las|un|una|unos|unas) /.test(es)
const isNumber = (en: string) => /^[\d.,]+$/.test(en)
const shape = (e: Entry) => (isNumber(e.en) ? 'num' : isNounish(e.es) ? 'noun' : e.es.includes(' ') ? 'phrase' : 'word')

function distractors(target: Entry, deck: Entry[], level: Level, rng: Rng, n: number): Entry[] {
  const sh = shape(target)
  const ok = (e: Entry) => e.id !== target.id && e.en !== target.en
  const tiers = [
    deck.filter((e) => ok(e) && e.topic === target.topic && shape(e) === sh && e.level <= Math.max(level, target.level) + 1),
    deck.filter((e) => ok(e) && e.topic === target.topic),
    deck.filter((e) => ok(e) && shape(e) === sh),
    deck.filter(ok),
  ]
  const out: Entry[] = []
  for (const pool of tiers) {
    for (const e of rng.shuffle(pool)) {
      if (out.length >= n) break
      if (!out.some((o) => o.id === e.id)) out.push(e)
    }
    if (out.length >= n) break
  }
  return out
}

/**
 * Picks a round: due words first (lowest box, oldest first, at most half the
 * round), then new words weighted to the current level, then the least
 * recently seen. Same level + seed + store = same round.
 */
export function buildRound(level: Level, rng: Rng, deck: Entry[], store: Store): Question[] {
  const spec = LEVELS[level]
  const pool = deck.filter((e) => e.level <= level)
  const now = store.round
  const due = pool
    .filter((e) => store.cards[e.id] && isDue(store.cards[e.id], now))
    .sort((a, b) => store.cards[a.id].box - store.cards[b.id].box || store.cards[a.id].last - store.cards[b.id].last || (a.id < b.id ? -1 : 1))
  const chosen: Entry[] = due.slice(0, Math.ceil(spec.count / 2))
  const taken = new Set(chosen.map((e) => e.id))

  // New words: mostly from the current level, one slot in three from lower levels so the basics keep coming.
  const fresh = rng.shuffle(pool.filter((e) => !store.cards[e.id]))
  const atLevel = fresh.filter((e) => e.level === level)
  const below = fresh.filter((e) => e.level < level)
  while (chosen.length < spec.count && (atLevel.length || below.length)) {
    const fromBelow = below.length && (!atLevel.length || chosen.length % 3 === 2)
    const e = (fromBelow ? below : atLevel).shift()!
    if (!taken.has(e.id)) {
      chosen.push(e)
      taken.add(e.id)
    }
  }
  if (chosen.length < spec.count) {
    const seen = pool
      .filter((e) => !taken.has(e.id))
      .sort((a, b) => (store.cards[a.id]?.last ?? -1) - (store.cards[b.id]?.last ?? -1) || (a.id < b.id ? -1 : 1))
    for (const e of seen) {
      if (chosen.length >= spec.count) break
      chosen.push(e)
    }
  }

  return rng.shuffle(chosen).map((e) => {
    let kind: QuestionKind = (['es-en', 'en-es', 'type'] as const)[rng.weightedIndex(spec.mix)]
    // Typing a word never met before is a guess, not recall: the first meeting is multiple choice.
    if (kind === 'type' && !store.cards[e.id]) kind = 'en-es'
    if (kind === 'type') return { id: e.id, kind }
    const wrong = distractors(e, deck, level, rng, 3)
    const opts = rng.shuffle([e, ...wrong])
    return {
      id: e.id,
      kind,
      options: opts.map((o) => (kind === 'es-en' ? o.en : o.es)),
      answer: opts.indexOf(e),
    }
  })
}

export function roundScore(correct: number, total: number): number {
  return total ? correct / total : 0
}
