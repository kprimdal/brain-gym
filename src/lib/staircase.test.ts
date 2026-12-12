import { describe, expect, it } from 'vitest'
import { applyScore, initialLevelState } from './staircase'
import type { LevelState } from './storage'

function run(scores: number[], start: LevelState = initialLevelState()) {
  let s = start
  const changes: number[] = []
  for (const score of scores) {
    const r = applyScore(s, score)
    s = r.state
    changes.push(r.change)
  }
  return { s, changes }
}

describe('staircase', () => {
  it('two consecutive high scores raise the level', () => {
    const { s, changes } = run([0.9, 0.85])
    expect(s.level).toBe(2)
    expect(changes).toEqual([0, 1])
  })

  it('a middling score breaks the streak', () => {
    expect(run([0.9, 0.7, 0.9]).s.level).toBe(1)
    expect(run([0.9, 0.7, 0.9, 0.95]).s.level).toBe(2)
  })

  it('two consecutive low scores lower the level', () => {
    const { s, changes } = run([0.3, 0.49], { level: 3, up: 0, down: 0 })
    expect(s.level).toBe(2)
    expect(changes).toEqual([0, -1])
  })

  it('a high score resets a low streak and vice versa', () => {
    expect(run([0.2, 0.9, 0.2], { level: 3, up: 0, down: 0 }).s.level).toBe(3)
    expect(run([0.9, 0.2, 0.9], { level: 3, up: 0, down: 0 }).s.level).toBe(3)
  })

  it('needs a fresh pair after a change', () => {
    const { s } = run([0.9, 0.9, 0.9])
    expect(s.level).toBe(2)
    expect(s.up).toBe(1)
  })

  it('stays within 1..5', () => {
    expect(run(Array(20).fill(1)).s.level).toBe(5)
    expect(run(Array(20).fill(0)).s.level).toBe(1)
  })

  it('treats 0.5 as not low and 0.85 as high', () => {
    expect(run([0.5, 0.5], { level: 2, up: 0, down: 0 }).s.level).toBe(2)
    expect(run([0.85, 0.85]).s.level).toBe(2)
  })
})
