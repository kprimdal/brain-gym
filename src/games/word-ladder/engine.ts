/**
 * Word ladder engine: lexicon, one-letter neighbours, breadth-first search.
 * Pure, no DOM. The word data is passed in so tests and the UI share it.
 */

export interface Lexicon {
  /** Every accepted word -> tier (1-3 common, 4 validation only). */
  tier: Map<string, number>
  /** Memo of all-tier neighbours per word. */
  adj: Map<string, string[]>
  /** Licence notice of the word data (kept with the data in the bundle). */
  notice?: string
}

export function makeLexicon(tiers: readonly string[]): Lexicon {
  const tier = new Map<string, number>()
  tiers.forEach((t, i) => {
    for (const w of t.split(' ')) if (w) tier.set(w, i + 1)
  })
  return { tier, adj: new Map() }
}

const A = 'abcdefghijklmnopqrstuvwxyz'

/** Words one letter away from `w` whose tier is <= maxTier, alphabetical. */
export function neighbours(lex: Lexicon, w: string, maxTier = 4): string[] {
  let all = lex.adj.get(w)
  if (!all) {
    all = []
    for (let i = 0; i < w.length; i++) {
      const head = w.slice(0, i)
      const tail = w.slice(i + 1)
      for (const c of A) {
        if (c === w[i]) continue
        const n = head + c + tail
        if (lex.tier.has(n)) all.push(n)
      }
    }
    all.sort()
    lex.adj.set(w, all)
  }
  return maxTier >= 4 ? all : all.filter((n) => lex.tier.get(n)! <= maxTier)
}

/** True when a and b have equal length and differ in exactly one position. */
export function oneApart(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 1) return false
  return d === 1
}

/** BFS distances from `from` over words of tier <= maxTier. `from` itself is always included. */
export function distances(lex: Lexicon, from: string, maxTier = 4, limit = Infinity): Map<string, number> {
  const dist = new Map<string, number>([[from, 0]])
  let frontier = [from]
  let d = 0
  while (frontier.length && d < limit) {
    d++
    const next: string[] = []
    for (const w of frontier) {
      for (const n of neighbours(lex, w, maxTier)) {
        if (!dist.has(n)) {
          dist.set(n, d)
          next.push(n)
        }
      }
    }
    frontier = next
  }
  return dist
}

/**
 * One shortest path from `from` to `to` over tier <= maxTier (endpoints may be any tier),
 * inclusive of both ends, or null. Ties are broken alphabetically so it is deterministic.
 */
export function shortestPath(lex: Lexicon, from: string, to: string, maxTier = 4): string[] | null {
  if (from === to) return [from]
  const prev = new Map<string, string>([[from, '']])
  let frontier = [from]
  while (frontier.length) {
    const next: string[] = []
    for (const w of frontier) {
      for (const n of neighbours(lex, w, 4)) {
        if (prev.has(n)) continue
        if (n !== to && (lex.tier.get(n) ?? 9) > maxTier) continue
        prev.set(n, w)
        if (n === to) {
          const path = [to]
          let p = w
          while (p) {
            path.push(p)
            p = prev.get(p)!
          }
          return path.reverse()
        }
        next.push(n)
      }
    }
    frontier = next
  }
  return null
}

/**
 * Crude inflection test, so endpoints are base words ("cold", not "colds" or "coded").
 * False positives only make a word ineligible as an endpoint; they never reject input.
 */
export function looksInflected(w: string, has: (x: string) => boolean): boolean {
  if (w.endsWith('s') && !w.endsWith('ss') && has(w.slice(0, -1))) return true
  if (w.endsWith('es') && has(w.slice(0, -2))) return true
  if (w.endsWith('ies') && has(w.slice(0, -3) + 'y')) return true
  if (w.endsWith('ied') && has(w.slice(0, -3) + 'y')) return true
  if (w.endsWith('ing') && (has(w.slice(0, -3)) || has(w.slice(0, -3) + 'e') || (w.length > 5 && w[w.length - 4] === w[w.length - 5] && has(w.slice(0, -4))))) return true
  if (w.endsWith('est') && (has(w.slice(0, -3)) || has(w.slice(0, -2)))) return true
  if (w.endsWith('ed') && (has(w.slice(0, -2)) || has(w.slice(0, -1)))) return true
  if (w.endsWith('ed') && w.length > 4 && w[w.length - 3] === w[w.length - 4] && has(w.slice(0, -3))) return true
  if (w.endsWith('er') && (has(w.slice(0, -2)) || has(w.slice(0, -1)))) return true
  return false
}
