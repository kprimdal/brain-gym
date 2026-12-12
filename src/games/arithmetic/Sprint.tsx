import { useEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { NumberPad, phoneKeys } from '../../ui/NumberPad'
import { nextProblem, SPRINT_MS, sprintScore, TARGET, type Problem } from './generator'
import './sprint.css'

const KEYS = phoneKeys()

export function Sprint({ level, seed, paused, onFinish }: GameProps) {
  const rng = useRef(createRng(seed))
  const [problem, setProblem] = useState<Problem>(() => nextProblem(level, rng.current))
  const [typed, setTyped] = useState('')
  const [correct, setCorrect] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [flash, setFlash] = useState<null | { ok: boolean; answer: number }>(null)
  const clock = useActiveClock(paused, 100)
  const done = useRef(false)
  const left = Math.max(0, SPRINT_MS - clock.elapsed)

  useEffect(() => {
    if (left > 0 || done.current) return
    done.current = true
    const attempts = correct + wrong
    const acc = attempts ? Math.round((correct / attempts) * 100) : 0
    onFinish({
      completed: true,
      score: sprintScore(level, correct, wrong),
      mistakes: wrong,
      durationMs: SPRINT_MS,
      summary: `${correct} correct, ${acc}% accuracy. Target for this level: ${TARGET[level]}.`,
    })
  }, [left])

  const press = (key: string) => {
    if (paused || done.current || flash?.ok === false) return
    if (key === 'back') return setTyped((t) => t.slice(0, -1))
    if (!/^\d$/.test(key)) return
    const next = (typed + key).replace(/^0+(?=\d)/, '')
    const target = String(problem.answer)
    if (next.length < target.length) return setTyped(next)
    if (next === target) {
      setCorrect((c) => c + 1)
      setFlash({ ok: true, answer: problem.answer })
      setTyped('')
      setProblem(nextProblem(level, rng.current, problem))
      setTimeout(() => setFlash((f) => (f?.ok ? null : f)), 250)
    } else {
      setWrong((w) => w + 1)
      setTyped(next)
      setFlash({ ok: false, answer: problem.answer })
      setTimeout(() => {
        setFlash(null)
        setTyped('')
        setProblem((p) => nextProblem(level, rng.current, p))
      }, 900)
    }
  }

  const live = useRef(press)
  live.current = press
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) live.current(e.key)
      else if (e.key === 'Backspace') live.current('back')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const secs = Math.ceil(left / 1000)
  return (
    <div class="ar">
      <div class="ar-head">
        <div class="ar-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${left / SPRINT_MS})` }} />
        </div>
        <div class="ar-counts">
          <span data-testid="ar-correct">{correct} correct</span>
          <span class="ar-left" role="timer" aria-label="Seconds left">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
          </span>
        </div>
      </div>
      <div class="ar-stage">
        <p class="ar-problem" data-testid="ar-problem">
          {problem.text}
        </p>
        <p class={`ar-answer${flash && !flash.ok ? ' is-wrong' : ''}${flash?.ok ? ' is-ok' : ''}`} aria-live="polite">
          {typed || ' '}
        </p>
        <p class="ar-hint">{flash && !flash.ok ? `= ${flash.answer}` : ' '}</p>
      </div>
      <NumberPad keys={KEYS} columns={3} onPress={press} class="ar-pad" disabled={paused} />
    </div>
  )
}
