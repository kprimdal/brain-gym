import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import {
  apply3,
  CONFIG,
  isAsymmetric2,
  isAsymmetric3,
  isReadable,
  key2,
  key3,
  makeTrials,
  mirror2,
  mirror3,
  rot2,
  ROTATIONS,
  rotations2,
  RZ,
  turnFlipScore,
  type Cell2,
  type Trial2D,
  type Trial3D,
} from './shapes'

/** The right figure of a 2D trial, snapped to the grid (only valid for multiples of 90°). */
function right2(t: Trial2D): string {
  let c: Cell2[] = t.mirrored ? mirror2(t.cells) : t.cells
  for (let a = 0; a < t.rightAngle; a += 90) c = rot2(c)
  return key2(c)
}

describe('turn-flip', () => {
  it('has the 24 cube rotations', () => {
    expect(ROTATIONS).toHaveLength(24)
    expect(new Set(ROTATIONS.map((m) => m.join())).size).toBe(24)
  })

  it('recognises symmetric and chiral flat shapes', () => {
    const L: Cell2[] = [[0, 0], [0, 1], [0, 2], [1, 2]]
    const T: Cell2[] = [[0, 0], [1, 0], [2, 0], [1, 1]]
    const S: Cell2[] = [[1, 0], [2, 0], [0, 1], [1, 1]]
    expect(isAsymmetric2(L)).toBe(true)
    expect(isAsymmetric2(T)).toBe(false)
    expect(isAsymmetric2(S)).toBe(false) // chiral but has 180° symmetry
  })

  for (const level of [1, 2, 3, 4, 5]) {
    it(`level ${level}: every trial is well formed and answerable`, () => {
      const cfg = CONFIG[level]
      for (let s = 0; s < 40; s++) {
        const trials = makeTrials(level, createRng(s))
        expect(trials).toHaveLength(80)
        expect(trials.filter((t) => t.mirrored)).toHaveLength(40)
        for (const t of trials) {
          expect(t.dim).toBe(cfg.dim)
          if (t.dim === 2) {
            expect(t.cells).toHaveLength(cfg.cells)
            expect(isAsymmetric2(t.cells)).toBe(true)
            expect((t.rightAngle - t.leftAngle + 360) % 360).not.toBe(0)
            expect(t.rightAngle % cfg.angleStep!).toBe(0)
            if (!cfg.tiltLeft) expect(t.leftAngle).toBe(0)
            if (cfg.angleStep === 90) {
              const r = right2(t)
              const own = rotations2(t.cells)
              // A "same" answer is a rotation; a mirror never is.
              expect(own.includes(r)).toBe(!t.mirrored)
              expect(r).not.toBe(key2(t.cells))
            }
          } else {
            checkTrial3(t, cfg.cells, !!cfg.verticalOnly)
          }
        }
      }
    })
  }

  it('is deterministic', () => {
    for (const level of [1, 3, 5]) expect(makeTrials(level, createRng(9))).toEqual(makeTrials(level, createRng(9)))
    expect(makeTrials(4, createRng(1))).not.toEqual(makeTrials(4, createRng(2)))
  })

  it('generates quickly', () => {
    const t0 = performance.now()
    for (let s = 0; s < 10; s++) makeTrials(5, createRng(s))
    expect((performance.now() - t0) / 10).toBeLessThan(100)
  })

  it('scores net right answers against the level target', () => {
    expect(turnFlipScore(1, 26, 0)).toBe(1)
    expect(turnFlipScore(1, 30, 0)).toBe(1)
    expect(turnFlipScore(5, 10, 2)).toBeCloseTo(0.8)
    expect(turnFlipScore(3, 10, 10)).toBe(0)
    expect(turnFlipScore(3, 5, 9)).toBe(0)
  })
})

function checkTrial3(t: Trial3D, cells: number, verticalOnly: boolean) {
  expect(t.left).toHaveLength(cells)
  expect(t.right).toHaveLength(cells)
  expect(isReadable(t.left)).toBe(true)
  expect(isReadable(t.right)).toBe(true)
  expect(isAsymmetric3(t.left)).toBe(true)
  expect(key3(t.right)).not.toBe(key3(t.left))
  const rotKeys = ROTATIONS.map((m) => key3(apply3(m, t.left)))
  const mirKeys = ROTATIONS.map((m) => key3(apply3(m, mirror3(t.left))))
  const r = key3(t.right)
  expect(rotKeys.includes(r)).toBe(!t.mirrored)
  expect(mirKeys.includes(r)).toBe(t.mirrored)
  if (verticalOnly && !t.mirrored) {
    // Reachable by turning about the vertical axis alone.
    let c = t.left
    const keys: string[] = []
    for (let k = 0; k < 3; k++) keys.push(key3((c = apply3(RZ, c))))
    expect(keys).toContain(r)
  }
}

describe('how-to picture', () => {
  it('uses a figure whose mirror image is never a turn of it', async () => {
    const { EXAMPLE } = await import('./howto')
    expect(isAsymmetric2(EXAMPLE)).toBe(true)
  })
})
