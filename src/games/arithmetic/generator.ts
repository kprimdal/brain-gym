import type { Rng } from '../../lib/rng'

export interface Problem {
  /** Display text using ×, ÷ and − (U+2212). */
  text: string
  answer: number
}

export const SPRINT_MS = 90_000

/** Correct answers in 90 s that count as a full score, per level (index 1..5). */
export const TARGET = [0, 30, 22, 18, 14, 10]

const MINUS = '−'

function add(a: number, b: number): Problem {
  return { text: `${a} + ${b}`, answer: a + b }
}
function sub(a: number, b: number): Problem {
  const [x, y] = a >= b ? [a, b] : [b, a]
  return { text: `${x} ${MINUS} ${y}`, answer: x - y }
}
function mul(a: number, b: number): Problem {
  return { text: `${a} × ${b}`, answer: a * b }
}
/** Division built from its answer, so it is always whole. */
function div(divisor: number, quotient: number): Problem {
  return { text: `${divisor * quotient} ÷ ${divisor}`, answer: quotient }
}

type Maker = (r: Rng) => Problem

/** [weight, maker] per level. Every answer is a whole number >= 0. */
const LEVELS: Record<number, [number, Maker][]> = {
  1: [
    [1, (r) => add(r.int(1, 9), r.int(1, 9))],
    [1, (r) => sub(r.int(1, 9), r.int(1, 9))],
  ],
  2: [
    [3, (r) => (r.chance(0.5) ? add(r.int(11, 89), r.int(2, 9)) : sub(r.int(11, 99), r.int(2, 9)))],
    [3, (r) => {
      const a = r.int(11, 79)
      return r.chance(0.5) ? add(a, r.int(10, 99 - a)) : sub(r.int(20, 99), r.int(10, 19))
    }],
    [3, (r) => mul(r.int(2, 9), r.int(2, 9))],
  ],
  3: [
    [4, (r) => (r.chance(0.5) ? add(r.int(12, 99), r.int(12, 99)) : sub(r.int(30, 99), r.int(11, 29)))],
    [3.5, (r) => mul(r.int(2, 12), r.int(2, 12))],
    [2.5, (r) => div(r.int(2, 12), r.int(2, 12))],
  ],
  4: [
    [3, (r) => mul(r.int(12, 99), r.int(3, 9))],
    [2.5, (r) => div(r.int(3, 9), r.int(12, 40))],
    [2.5, (r) => (r.chance(0.5) ? add(r.int(100, 899), r.int(12, 99)) : sub(r.int(100, 999), r.int(12, 99)))],
    [2, (r) => mul(r.int(6, 12), r.int(6, 12))],
  ],
  5: [
    [2.5, (r) => mul(r.int(12, 39), r.int(11, 19))],
    [1.5, (r) => div(r.int(3, 9), r.int(15, 99))],
    [1.5, (r) => sub(r.int(200, 999), r.int(101, 199))],
    [4.5, chain],
  ],
}

/** Mixed chains with normal precedence (× and ÷ before + and −). */
function chain(r: Rng): Problem {
  switch (r.int(0, 3)) {
    case 0: {
      const a = r.int(10, 60)
      const b = r.int(2, 9)
      const c = r.int(3, 12)
      return { text: `${a} + ${b} × ${c}`, answer: a + b * c }
    }
    case 1: {
      const a = r.int(3, 12)
      const b = r.int(3, 12)
      const c = r.int(1, a * b - 1)
      return { text: `${a} × ${b} ${MINUS} ${c}`, answer: a * b - c }
    }
    case 2: {
      const c = r.int(3, 9)
      const q = r.int(4, 15)
      const total = c * q
      const a = r.int(1, total - 1)
      return { text: `(${a} + ${total - a}) ÷ ${c}`, answer: q }
    }
    default: {
      const a = r.int(20, 99)
      const b = r.int(10, a)
      const c = r.int(2, 50)
      return { text: `${a} ${MINUS} ${b} + ${c}`, answer: a - b + c }
    }
  }
}

export function makeProblem(level: number, rng: Rng): Problem {
  const table = LEVELS[level] ?? LEVELS[1]
  const i = rng.weightedIndex(table.map(([w]) => w))
  return table[i][1](rng)
}

/** Next problem, never the same text twice in a row. */
export function nextProblem(level: number, rng: Rng, previous?: Problem): Problem {
  for (let n = 0; n < 20; n++) {
    const p = makeProblem(level, rng)
    if (!previous || p.text !== previous.text) return p
  }
  return makeProblem(level, rng)
}

/** min(1, correct / target) × accuracy. */
export function sprintScore(level: number, correct: number, wrong: number): number {
  const target = TARGET[level] ?? TARGET[1]
  const attempts = correct + wrong
  const accuracy = attempts === 0 ? 0 : correct / attempts
  return Math.min(1, correct / target) * accuracy
}
