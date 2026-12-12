import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { extent, flipped, generateSnug, LEVELS, MAX_PIECE, MIN_PIECE, orient, shapeKey, turned, type XY } from './generator'
import * as M from './model'

const key = (cells: XY[]) => cells.map(([x, y]) => `${x},${y}`).sort().join(' ')

describe('snug generator', () => {
  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: the known tiling covers the board exactly`, () => {
      const cfg = LEVELS[level]
      for (let s = 0; s < 200; s++) {
        const p = generateSnug(level, createRng(s))
        expect(p.size).toBe(cfg.size)
        expect(p.pieces).toHaveLength(cfg.pieces)
        const grid = new Array(p.size * p.size).fill(-1)
        p.pieces.forEach((piece, i) => {
          expect(piece.cells.length).toBeGreaterThanOrEqual(MIN_PIECE)
          expect(piece.cells.length).toBeLessThanOrEqual(MAX_PIECE)
          for (const [x, y] of piece.cells) {
            const cx = p.solution[i][0] + x
            const cy = p.solution[i][1] + y
            expect(cx).toBeGreaterThanOrEqual(0)
            expect(cy).toBeLessThan(p.size)
            expect(grid[cy * p.size + cx]).toBe(-1)
            grid[cy * p.size + cx] = i
          }
          if (cfg.shuffle === 'none') expect(p.start[i]).toBe(0)
          if (cfg.shuffle === 'turn') expect(p.start[i]).toBeLessThan(4)
        })
        expect(grid.every((v) => v >= 0)).toBe(true)
        // Variety: no shape more than twice, at most one straight piece.
        const counts = new Map<string, number>()
        p.pieces.forEach((pc) => counts.set(shapeKey(pc.cells), (counts.get(shapeKey(pc.cells)) ?? 0) + 1))
        expect(Math.max(...counts.values())).toBeLessThanOrEqual(2)
        expect(p.pieces.filter((pc) => Math.min(extent(pc.cells).w, extent(pc.cells).h) === 1).length).toBeLessThanOrEqual(1)
      }
    }, 30_000)
  }

  it('is deterministic and fast', () => {
    expect(generateSnug(4, createRng(3))).toEqual(generateSnug(4, createRng(3)))
    expect(generateSnug(4, createRng(3))).not.toEqual(generateSnug(4, createRng(4)))
    const t0 = performance.now()
    for (let s = 0; s < 50; s++) generateSnug(5, createRng(s))
    expect((performance.now() - t0) / 50).toBeLessThan(50)
  })

  it('turns and flips like the screen does', () => {
    const L: XY[] = [[0, 0], [0, 1], [0, 2], [1, 2]]
    // Turning four times, or flipping twice, is a no-op.
    for (let o = 0; o < 8; o++) {
      expect(turned(turned(turned(turned(o))))).toBe(o)
      expect(flipped(flipped(o))).toBe(o)
      // Flip really mirrors the current figure left-right.
      const cur = orient(L, o)
      const { w } = extent(cur)
      expect(key(orient(L, flipped(o)))).toBe(key(cur.map(([x, y]) => [w - 1 - x, y] as XY)))
      // Turn is a quarter clockwise: (x, y) -> (h - 1 - y, x).
      const { h } = extent(cur)
      expect(key(orient(L, turned(o)))).toBe(key(cur.map(([x, y]) => [h - 1 - y, x] as XY)))
    }
    expect(new Set(Array.from({ length: 8 }, (_, o) => key(orient(L, o)))).size).toBe(8)
  })
})

describe('snug model', () => {
  const solve = (s: M.SnugState) => {
    // Put every piece in its known orientation and place.
    s.puzzle.pieces.forEach((_, i) => {
      let guard = 0
      while (key(M.shapeOf(s, i)) !== key(s.puzzle.pieces[i].cells) && guard++ < 8) {
        s = M.reorient(s, i, guard === 4 ? 'flip' : 'turn').state
      }
      s = M.placeAt(s, i, s.puzzle.solution[i])
    })
    return s
  }

  it('can be filled from the tray at every level', () => {
    for (const level of [1, 2, 3, 4, 5])
      for (let seed = 0; seed < 30; seed++) {
        const s = solve(M.newState(generateSnug(level, createRng(seed))))
        expect(M.isSolved(s)).toBe(true)
        expect(M.isSolved(JSON.parse(JSON.stringify(s)))).toBe(true)
      }
  })

  it('rejects overlaps and out-of-bounds drops', () => {
    let s = M.newState(generateSnug(2, createRng(1)))
    const i = 0
    s = M.placeAt(s, i, [0, 0])
    expect(s.place[i].at).toEqual([0, 0])
    const [cx, cy] = M.shapeOf(s, i)[0]
    for (let j = 1; j < s.puzzle.pieces.length; j++) {
      // Any anchor that lands one of j's cells on one of piece 0's cells is refused.
      const [jx, jy] = M.shapeOf(s, j)[0]
      expect(M.fits(s, j, s.place[j].o, [cx - jx, cy - jy])).toBe(false)
    }
    expect(M.placeAt(s, 1, [-1, 0]).place[1].at).toBe(null)
    expect(M.placeAt(s, 1, [s.puzzle.size, 0]).place[1].at).toBe(null)
  })

  it('undo, tray and clear', () => {
    let s = M.newState(generateSnug(1, createRng(2)))
    s = M.placeAt(s, 0, s.puzzle.solution[0])
    expect(s.place[0].at).toEqual(s.puzzle.solution[0])
    s = M.toTray(s, 0)
    expect(s.place[0].at).toBe(null)
    s = M.undo(s)
    expect(s.place[0].at).toEqual(s.puzzle.solution[0])
    s = M.clearBoard(s)
    expect(s.place.every((p) => !p.at)).toBe(true)
    expect(M.undo(s).place[0].at).toEqual(s.puzzle.solution[0])
  })

  it('turning on the board pivots or reports no room', () => {
    // A full board leaves no room to turn anything that is not symmetric.
    const full = solve(M.newState(generateSnug(3, createRng(7))))
    for (let i = 0; i < full.puzzle.pieces.length; i++) {
      const r = M.reorient(full, i, 'turn')
      if (r.blocked) expect(r.state).toBe(full)
      else expect(M.isSolved(r.state) || r.state.place[i].at !== null).toBe(true)
    }
    // Alone on the board a piece turns in place.
    let s = M.newState(generateSnug(5, createRng(7)))
    s = M.placeAt(s, 0, [3, 3])
    const r = M.reorient(s, 0, 'turn')
    expect(r.blocked).toBe(false)
    expect(r.state.place[0].o).toBe(turned(s.place[0].o))
  })

  it('scores time against the target', () => {
    expect(M.snugScore(1, 60_000)).toBe(1)
    expect(M.snugScore(1, 180_000)).toBeCloseTo(0.7)
    expect(M.snugScore(1, 270_000)).toBeCloseTo(0.45)
    expect(M.snugScore(1, 10 * 60_000)).toBeCloseTo(0.35)
  })
})
