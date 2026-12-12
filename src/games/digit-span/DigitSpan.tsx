import { useEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import type { GameProps } from '../../lib/types'
import { NumberPad, phoneKeys } from '../../ui/NumberPad'
import { CONFIG, LEAD_MS, makeDigits, RESULT_MS, rightBeforeError, showDuration, shownAt } from './generator'
import { spanScore, spanStart, spanStep, type SpanState } from './span'
import './digit-span.css'

type Phase = 'show' | 'input' | 'result'

export function DigitSpan({ level, seed, paused, onFinish }: GameProps) {
  const cfg = CONFIG[level] ?? CONFIG[1]
  const clock = useActiveClock(paused, 50)
  const [span, setSpan] = useState<SpanState>(() => spanStart(cfg))
  const [digits, setDigits] = useState<number[]>(() => makeDigits(seed, cfg.start, 0))
  const [phase, setPhase] = useState<Phase>('show')
  const [entry, setEntry] = useState<number[]>([])
  const [missed, setMissed] = useState(0)
  const phaseStart = useRef(0)
  const done = useRef(false)

  const inPhase = clock.elapsed - phaseStart.current
  const go = (p: Phase) => {
    phaseStart.current = clock.now()
    setPhase(p)
  }

  useEffect(() => {
    if (paused || done.current) return
    if (phase === 'show' && inPhase - LEAD_MS >= showDuration(cfg, digits.length)) go('input')
    else if (phase === 'result' && inPhase >= RESULT_MS) {
      if (span.over) {
        done.current = true
        onFinish({
          completed: true,
          score: spanScore(cfg, span),
          mistakes: missed,
          summary: span.longest
            ? `Longest span backwards: ${span.longest}. Target for this level: ${cfg.target}.`
            : `No span completed. Target for this level: ${cfg.target}.`,
        })
        return
      }
      setDigits(makeDigits(seed, span.length, span.misses))
      setEntry([])
      go('show')
    }
  }, [clock.elapsed])

  const submit = () => {
    if (entry.length !== digits.length) return
    const right = rightBeforeError(digits, entry)
    if (right < digits.length) setMissed((m) => m + 1)
    setSpan((s) => spanStep(cfg, s, right))
    go('result')
  }

  const press = (key: string) => {
    if (paused || phase !== 'input' || done.current) return
    if (key === 'back') return setEntry((e) => e.slice(0, -1))
    if (key === 'enter') return submit()
    if (/^\d$/.test(key) && entry.length < digits.length) setEntry([...entry, Number(key)])
  }

  const live = useRef(press)
  live.current = press
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) live.current(e.key)
      else if (e.key === 'Backspace') live.current('back')
      else if (e.key === 'Enter') live.current('enter')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const showing = phase === 'show' ? shownAt(cfg, digits.length, inPhase - LEAD_MS) : -1
  const shownCount =
    phase === 'show' ? Math.max(0, Math.min(digits.length, Math.ceil((inPhase - LEAD_MS) / (cfg.showMs + cfg.gapMs)))) : digits.length
  const want = digits.slice().reverse()
  const ok = phase === 'result' && rightBeforeError(digits, entry) === digits.length
  const keys = phoneKeys({ enter: true, enterLabel: 'OK' }).map((k) =>
    k.key === 'enter' ? { ...k, disabled: entry.length !== digits.length } : k,
  )

  const status =
    phase === 'show'
      ? inPhase < LEAD_MS
        ? 'Get ready'
        : 'Remember'
      : phase === 'input'
        ? 'Type them backwards'
        : ok
          ? 'Correct'
          : 'Not quite'

  return (
    <div class="ds">
      <div class="ds-head">
        <span class="ds-len">{digits.length} digits</span>
        <span class={`ds-status is-${phase}${ok ? ' is-ok' : ''}`} aria-live="polite" data-testid="ds-status">
          {status}
        </span>
        <span class="ds-best">Best {span.longest || '–'}</span>
      </div>

      <div class="ds-stage">
        {phase === 'show' ? (
          <>
            <div class={`ds-card${showing >= 0 ? ' is-on' : ''}`} data-testid="ds-digit">
              {showing >= 0 ? digits[showing] : ''}
            </div>
            <div class="ds-dots" aria-hidden="true">
              {digits.map((_, k) => (
                <span key={k} class={k < shownCount ? 'is-done' : ''} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div class={`ds-slots ds-n-${digits.length}`} data-testid="ds-entry">
              {digits.map((_, k) => {
                const v = entry[k]
                const cls = phase === 'result' ? (v === want[k] ? ' is-ok' : ' is-wrong') : k === entry.length ? ' is-next' : ''
                return (
                  <span key={k} class={`ds-slot${cls}`}>
                    {v ?? ''}
                  </span>
                )
              })}
            </div>
            <p class="ds-answer">{phase === 'result' && !ok ? `Backwards: ${want.join(' ')}` : ' '}</p>
          </>
        )}
      </div>

      <NumberPad keys={keys} columns={3} onPress={press} class="ds-pad" disabled={paused || phase !== 'input'} />
    </div>
  )
}
