import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { LEVELS as ALL_LEVELS, type Level } from '../../lib/types'
import { TIERS } from './data/english'
import { distances, looksInflected, makeLexicon, neighbours, oneApart, shortestPath } from './engine'
import { endpoints, generateLadders, ladderScore, LEVELS } from './generator'
import * as M from './model'

const lex = makeLexicon(TIERS)

/** Independent plain BFS over the full word list, to cross-check par. */
function bfs(from: string, to: string): number {
  const words = new Set([...lex.tier.keys()].filter((w) => w.length === from.length))
  const seen = new Set([from])
  let frontier = [from]
  for (let d = 1; frontier.length; d++) {
    const next: string[] = []
    for (const w of frontier)
      for (const n of words)
        if (!seen.has(n) && oneApart(w, n)) {
          if (n === to) return d
          seen.add(n)
          next.push(n)
        }
    frontier = next
  }
  return -1
}

describe('word data', () => {
  it('has four tiers with sensible sizes and only 3-5 letter lowercase words', () => {
    expect(TIERS).toHaveLength(4)
    const all = [...lex.tier.keys()]
    expect(all.length).toBeGreaterThan(7000)
    expect(all.every((w) => /^[a-z]{3,5}$/.test(w))).toBe(true)
    expect(lex.tier.get('cold')).toBeLessThanOrEqual(2)
  })
  it('keeps blocked words out of the common tiers', () => {
    for (const w of ['rape', 'shit', 'sexy']) expect(lex.tier.get(w) ?? 4).toBe(4)
  })
})

describe('engine', () => {
  it('finds one-letter neighbours and shortest paths', () => {
    expect(neighbours(lex, 'cold')).toContain('bold')
    expect(neighbours(lex, 'cold')).toContain('cord')
    expect(oneApart('cold', 'cord')).toBe(true)
    expect(oneApart('cold', 'cold')).toBe(false)
    expect(oneApart('cold', 'warm')).toBe(false)
    const p = shortestPath(lex, 'cold', 'warm')!
    expect(p[0]).toBe('cold')
    expect(p[p.length - 1]).toBe('warm')
    expect(p.length - 1).toBe(distances(lex, 'cold').get('warm'))
  })
  it('spots common inflections', () => {
    const has = (x: string) => lex.tier.has(x)
    expect(looksInflected('cats', has)).toBe(true)
    expect(looksInflected('cries', has)).toBe(true)
    expect(looksInflected('cold', has)).toBe(false)
    expect(endpoints(lex, 4)).not.toContain('cats')
  })
})

describe('generator', () => {
  it('is deterministic per seed and level', () => {
    for (const level of ALL_LEVELS) {
      expect(generateLadders(level, createRng(7), lex)).toEqual(generateLadders(level, createRng(7), lex))
    }
    expect(generateLadders(3, createRng(1), lex)).not.toEqual(generateLadders(3, createRng(2), lex))
  })

  for (const level of ALL_LEVELS) {
    it(`level ${level}: par is the true shortest path and a common path of that length exists (40 seeds)`, () => {
      const spec = LEVELS[level]
      for (let seed = 1; seed <= 40; seed++) {
        const ladders = generateLadders(level as Level, createRng(seed * 7919), lex)
        expect(ladders.map((l) => l.par)).toEqual(spec.pars)
        const words = ladders.flatMap((l) => [l.start, l.end])
        expect(new Set(words).size).toBe(words.length)
        for (const l of ladders) {
          expect(l.start.length).toBe(spec.len)
          expect(lex.tier.get(l.start)).toBeLessThanOrEqual(2)
          expect(lex.tier.get(l.end)).toBeLessThanOrEqual(2)
          // Full-list BFS (the engine) agrees with the shortest-path claim.
          expect(distances(lex, l.start).get(l.end)).toBe(l.par)
          // The par path is valid and uses common words only.
          expect(l.path).toHaveLength(l.par + 1)
          expect(l.path[0]).toBe(l.start)
          expect(l.path[l.par]).toBe(l.end)
          for (let k = 1; k < l.path.length; k++) {
            expect(oneApart(l.path[k - 1], l.path[k])).toBe(true)
            expect(lex.tier.get(l.path[k])).toBeLessThanOrEqual(spec.pathTier)
          }
        }
      }
    }, 30000)
  }

  it('par agrees with an independent brute-force BFS', () => {
    for (const level of ALL_LEVELS) {
      for (const l of generateLadders(level, createRng(level * 101), lex)) expect(bfs(l.start, l.end)).toBe(l.par)
    }
  }, 30000)

  it('has a real difficulty slope', () => {
    const total = (lv: Level) => LEVELS[lv].pars.reduce((a, b) => a + b, 0)
    for (let lv = 2; lv <= 5; lv++) {
      const a = LEVELS[(lv - 1) as Level]
      const b = LEVELS[lv as Level]
      expect(b.len > a.len || total(lv as Level) > total((lv - 1) as Level)).toBe(true)
    }
  })

  it('generates fast', () => {
    const fresh = makeLexicon(TIERS)
    const t0 = performance.now()
    for (const level of ALL_LEVELS) generateLadders(level, createRng(99), fresh)
    // Five cold generations, including building neighbour lists, on a laptop.
    expect(performance.now() - t0).toBeLessThan(1000)
  })
})

describe('model and scoring', () => {
  const ladder = { start: 'cold', end: 'cord', par: 1, path: ['cold', 'cord'] }
  const two = { start: 'cold', end: 'word', par: 2, path: ['cold', 'cord', 'word'] }

  it('validates moves', () => {
    let s = M.newState(2, [two, ladder])
    let r = M.move(s, lex, 0, 'x')
    expect(r.result).toBe('invalid')
    expect(r.state.bad[0]).toBe(1)
    s = r.state
    r = M.move(s, lex, 0, 'c')
    expect(r.result).toBe('same')
    r = M.move(s, lex, 2, 'r')
    expect(r.result).toBe('ok')
    s = r.state
    expect(M.currentWord(s)).toBe('cord')
    expect(M.move(s, lex, 2, 'l').result).toBe('used')
    r = M.move(s, lex, 0, 'w')
    expect(r.result).toBe('solved')
    s = r.state
    expect(s.status[0]).toBe('solved')
    expect(M.moves(s, 0)).toBe(2)
    expect(M.move(s, lex, 0, 'l').result).toBe('same')
    s = M.nextLadder(s)
    expect(s.idx).toBe(1)
  })

  it('undo, hint and reveal', () => {
    let s = M.newState(2, [two])
    s = M.move(s, lex, 0, 'b').state // bold
    s = M.undo(s)
    expect(s.chains[0]).toEqual([])
    const h = M.hint(s, lex)
    expect(h.state.hints[0]).toBe(1)
    expect(oneApart('cold', M.currentWord(h.state))).toBe(true)
    // The hint follows a shortest path over common words (tier <= pathTier).
    const tier = LEVELS[2].pathTier
    const before = shortestPath(lex, 'cold', 'word', tier)!.length
    expect(shortestPath(lex, M.currentWord(h.state), 'word', tier)!.length).toBe(before - 1)
    const shown = M.reveal(s)
    expect(shown.status[0]).toBe('revealed')
    expect(shown.chains[0]).toEqual(['cord', 'word'])
    expect(M.score(shown)).toBe(0)
    expect(M.allDone(shown)).toBe(true)
  })

  it('scores against par', () => {
    expect(ladderScore(4, 4, 0, true)).toBe(1)
    expect(ladderScore(4, 5, 0, true)).toBeCloseTo(0.8)
    expect(ladderScore(4, 4, 1, true)).toBeCloseTo(0.85)
    expect(ladderScore(4, 40, 3, true)).toBe(0.2)
    expect(ladderScore(4, 4, 0, false)).toBe(0)
    // One move over par on each of three ladders lands in the "hold" band.
    const avg = (ladderScore(4, 5, 0, true) + ladderScore(5, 6, 0, true) + ladderScore(5, 6, 0, true)) / 3
    expect(avg).toBeGreaterThan(0.75)
    expect(avg).toBeLessThan(0.85)
  })

  it('state is JSON-safe and recognised on resume', () => {
    const s = M.newState(1, generateLadders(1, createRng(3), lex))
    const back = JSON.parse(JSON.stringify(s))
    expect(M.isState(back)).toBe(true)
    expect(back).toEqual(s)
    expect(M.isState({ v: 2 })).toBe(false)
  })
})
