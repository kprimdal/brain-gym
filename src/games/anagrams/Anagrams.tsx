import { useEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button, IconButton } from '../../ui/Button'
import { BackspaceIcon } from '../../ui/icons'
import { alternatives, isAnswer, LEVELS, makeRound, ROUND_MS, roundScore, type Anagram, type AnagramLexicon } from './generator'
import { loadLexicon } from './lexicon'
import './anagrams.css'

export function Anagrams(props: GameProps) {
  const [lex, setLex] = useState<AnagramLexicon | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadLexicon()
      .then((l) => live && setLex(l))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])
  if (failed) return <div class="ag-wait">Could not load the word list. Reload the app and try again.</div>
  if (!lex) {
    return (
      <div class="ag-wait" role="status">
        <span class="ag-spinner" aria-hidden="true" />
        Loading words…
      </div>
    )
  }
  return <Round {...props} lex={lex} />
}

type Flash = null | { kind: 'ok'; word: string; also: string[] } | { kind: 'bad' } | { kind: 'skip'; word: string }

function Round({ level, seed, paused, onFinish, lex }: GameProps & { lex: AnagramLexicon }) {
  const [first] = useState(() => makeRound(level, createRng(seed), lex))
  const round = useRef<Anagram[]>(first)
  const [idx, setIdx] = useState(0)
  const [order, setOrder] = useState<number[]>(() => round.current[0].letters.map((_, i) => i))
  /** Indexes into the scrambled letters, in the order the player tapped them. */
  const [picked, setPicked] = useState<number[]>([])
  const [solved, setSolved] = useState(0)
  const [skipped, setSkipped] = useState(0)
  const [flash, setFlash] = useState<Flash>(null)
  const [busy, setBusy] = useState(false)
  const [shuffles, setShuffles] = useState(0)
  const clock = useActiveClock(paused, 100)
  const done = useRef(false)
  const left = Math.max(0, ROUND_MS - clock.elapsed)

  // A local seeded stream for the Shuffle button, so it is reproducible too.
  const [shuffleRng] = useState(() => ({ current: createRng(seed ^ 0x5bd1e995) }))

  const cur = round.current[Math.min(idx, round.current.length - 1)]
  const guess = picked.map((i) => cur.letters[i]).join('')

  useEffect(() => {
    if (left > 0 || done.current) return
    done.current = true
    const target = LEVELS[level].target
    onFinish({
      completed: true,
      score: roundScore(level, solved, skipped),
      mistakes: skipped,
      durationMs: ROUND_MS,
      summary: `${solved} solved${skipped ? `, ${skipped} skipped` : ''}. Target for this level: ${target}.`,
    })
  }, [left])

  const advance = () => {
    const next = idx + 1
    if (next >= round.current.length) {
      // Very fast player: extend the round deterministically.
      round.current = round.current.concat(makeRound(level, createRng(seed + next), lex))
    }
    setIdx(next)
    setOrder(round.current[next].letters.map((_, i) => i))
    setPicked([])
    setFlash(null)
    setBusy(false)
  }

  const tap = (i: number) => {
    if (paused || busy || done.current || picked.includes(i)) return
    const next = [...picked, i]
    setPicked(next)
    if (next.length < cur.letters.length) {
      if (flash?.kind === 'bad') setFlash(null)
      return
    }
    const word = next.map((k) => cur.letters[k]).join('')
    if (isAnswer(lex, cur.letters, word)) {
      setSolved((n) => n + 1)
      setBusy(true)
      setFlash({ kind: 'ok', word, also: alternatives(lex, word).filter((w) => w !== word) })
      setTimeout(advance, 650)
    } else {
      setFlash({ kind: 'bad' })
    }
  }

  const back = () => {
    if (paused || busy || !picked.length) return
    setPicked(picked.slice(0, -1))
    setFlash(null)
  }
  const clear = () => {
    if (paused || busy) return
    setPicked([])
    setFlash(null)
  }
  const shuffle = () => {
    if (paused || busy) return
    setOrder(shuffleRng.current.shuffle(order))
    setShuffles((n) => n + 1)
  }
  const skip = () => {
    if (paused || busy || done.current) return
    setSkipped((n) => n + 1)
    setBusy(true)
    setFlash({ kind: 'skip', word: cur.word })
    setTimeout(advance, 1400)
  }

  // Laptop keyboard: type letters, Backspace, Escape clears, space shuffles.
  const live = useRef({ tap, back, clear, shuffle, cur, picked, order, paused })
  live.current = { tap, back, clear, shuffle, cur, picked, order, paused }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const L = live.current
      if (L.paused || e.altKey || e.metaKey || e.ctrlKey) return
      const k = e.key.toLowerCase()
      if (/^[a-z]$/.test(k)) {
        const i = L.order.find((j) => L.cur.letters[j] === k && !L.picked.includes(j))
        if (i !== undefined) L.tap(i)
      } else if (e.key === 'Backspace') L.back()
      else if (e.key === 'Escape') L.clear()
      else if (e.key === ' ') {
        e.preventDefault()
        L.shuffle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const n = cur.letters.length
  const cols = n <= 6 ? n : Math.ceil(n / 2)
  const slotState = flash?.kind === 'ok' ? ' is-ok' : flash?.kind === 'bad' ? ' is-bad' : flash?.kind === 'skip' ? ' is-skip' : ''
  const shown = flash?.kind === 'skip' ? flash.word : guess
  const secs = Math.ceil(left / 1000)

  return (
    <div class="ag" data-testid="ag">
      <div class="ag-head">
        <div class="ag-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${left / ROUND_MS})` }} />
        </div>
        <div class="ag-counts">
          <span data-testid="ag-solved">{solved} solved</span>
          <span role="timer" aria-label="Seconds left">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div class="ag-stage">
        <div class={`ag-slots${slotState}`} style={{ '--n': n }} data-testid="ag-slots" key={`s${idx}-${flash?.kind === 'bad' ? 'b' : ''}`}>
          {Array.from({ length: n }, (_, k) => (
            <span class={`ag-slot${shown[k] ? ' is-filled' : ''}`}>{(shown[k] ?? '').toUpperCase()}</span>
          ))}
        </div>
        <p class={`ag-msg${flash?.kind === 'bad' ? ' is-bad' : ''}`} aria-live="polite">
          {flash?.kind === 'bad'
            ? 'Not a word we know. Try another order.'
            : flash?.kind === 'skip'
              ? `It was ${flash.word.toUpperCase()}.`
              : flash?.kind === 'ok'
                ? flash.also.length
                  ? `Yes. Also: ${flash.also.slice(0, 2).join(', ')}.`
                  : 'Yes.'
                : `${n} letters`}
        </p>
        <div class="ag-tiles" style={{ gridTemplateColumns: `repeat(${cols}, var(--ag-tile))` }} key={`t${idx}-${shuffles}`}>
          {order.map((i) => (
            <button
              type="button"
              class="ag-tile"
              data-letter={cur.letters[i]}
              disabled={picked.includes(i) || busy || paused}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return
                e.preventDefault()
                tap(i)
              }}
              onClick={(e) => e.detail === 0 && tap(i)}
            >
              {cur.letters[i].toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div class="ag-tools">
        <Button size="sm" onClick={shuffle} disabled={paused || busy}>
          Shuffle
        </Button>
        <Button size="sm" onClick={clear} disabled={paused || busy || !picked.length}>
          Clear
        </Button>
        <IconButton label="Delete last letter" onClick={back} disabled={paused || busy || !picked.length} class="ag-back">
          <BackspaceIcon />
        </IconButton>
        <Button size="sm" variant="ghost" onClick={skip} disabled={paused || busy} data-testid="ag-skip">
          Skip
        </Button>
      </div>
    </div>
  )
}
