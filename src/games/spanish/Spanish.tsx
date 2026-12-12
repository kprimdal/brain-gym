import { useEffect, useRef, useState } from 'preact/hooks'
import { createRng } from '../../lib/rng'
import { getGameData, setGameData } from '../../lib/storage'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import * as M from './model'
import './spanish.css'

const GAME_ID = 'spanish'

let deckPromise: Promise<M.Entry[]> | null = null
function loadDeck(): Promise<M.Entry[]> {
  deckPromise ??= import('./deck').then((m) => M.parseDeck(m.DECK_TEXT))
  deckPromise.catch(() => (deckPromise = null))
  return deckPromise
}

interface Prepared {
  deck: Map<string, M.Entry>
  questions: M.Question[]
}

export function Spanish(props: GameProps) {
  const [prep, setPrep] = useState<Prepared | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadDeck()
      .then((deck) => {
        if (!live) return
        // Each round starts a new Leitner "day"; the boxes live in this game's own storage slot.
        const store = M.asStore(getGameData(GAME_ID))
        const next = { ...store, round: store.round + 1 }
        setGameData(GAME_ID, next)
        const questions = M.buildRound(props.level, createRng(props.seed), deck, next)
        setPrep({ deck: new Map(deck.map((e) => [e.id, e])), questions })
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])
  if (failed) return <div class="esp-wait">Could not load the word list. Reload the app and try again.</div>
  if (!prep) {
    return (
      <div class="esp-wait" role="status">
        <span class="esp-spinner" aria-hidden="true" />
        Loading words…
      </div>
    )
  }
  return <Drill {...props} prep={prep} />
}

type Answered = { ok: boolean; picked?: number; typed?: string; verdict?: M.Verdict }

function Drill({ paused, onFinish, prep }: GameProps & { prep: Prepared }) {
  const { questions, deck } = prep
  const [idx, setIdx] = useState(0)
  const [answered, setAnswered] = useState<Answered | null>(null)
  const [correct, setCorrect] = useState(0)
  const [missed, setMissed] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const done = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const q = questions[idx]
  const entry = deck.get(q.id)!
  const total = questions.length

  const remember = (ok: boolean) => {
    const store = M.asStore(getGameData(GAME_ID))
    setGameData(GAME_ID, M.record(store, entry.id, ok))
  }

  const settle = (a: Answered) => {
    setAnswered(a)
    remember(a.ok)
    if (a.ok) setCorrect((c) => c + 1)
    else setMissed((m) => [...m, entry.id])
  }

  const pick = (i: number) => {
    if (paused || answered || done.current) return
    settle({ ok: i === q.answer, picked: i })
  }

  const submit = () => {
    if (paused || answered || done.current) return
    if (!typed.trim()) return inputRef.current?.focus()
    const verdict = M.checkTyped(entry, typed)
    settle({ ok: verdict.ok, typed, verdict })
  }

  const giveUp = () => {
    if (paused || answered || done.current) return
    settle({ ok: false, typed: '', verdict: { ok: false, note: null } })
  }

  const next = () => {
    if (paused || !answered || done.current) return
    if (idx === total - 1) {
      done.current = true
      const wrong = missed.length
      onFinish({
        completed: true,
        score: M.roundScore(correct, total),
        mistakes: wrong,
        summary: `${correct} of ${total} right.${wrong ? ` ${wrong === 1 ? 'The one you missed comes' : `The ${wrong} you missed come`} back next round.` : ''}`,
      })
      return
    }
    setIdx(idx + 1)
    setAnswered(null)
    setTyped('')
  }

  // A right multiple-choice answer moves on by itself; anything else waits for Next.
  useEffect(() => {
    if (!answered) return
    if (answered.ok && q.kind !== 'type' && !paused) {
      const t = setTimeout(next, 750)
      return () => clearTimeout(t)
    }
  }, [answered, paused])

  useEffect(() => {
    if (q.kind === 'type' && !answered) inputRef.current?.focus({ preventScroll: true })
  }, [idx])

  // Laptop keyboard: 1-4 pick an option, Enter goes on.
  const live = useRef({ pick, next, answered, q })
  live.current = { pick, next, answered, q }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const L = live.current
      if (e.altKey || e.metaKey || e.ctrlKey) return
      if (L.answered && e.key === 'Enter') {
        e.preventDefault()
        L.next()
      } else if (!L.answered && L.q.kind !== 'type' && /^[1-4]$/.test(e.key)) L.pick(Number(e.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const prompt = q.kind === 'es-en' ? entry.es : entry.en
  const direction = q.kind === 'es-en' ? 'What does it mean?' : q.kind === 'en-es' ? 'Which is the Spanish?' : 'Type it in Spanish'

  return (
    <div class={`esp${q.kind === 'type' ? ' is-typed' : ''}`} data-testid="esp">
      <div class="esp-head">
        <div class="esp-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${(idx + (answered ? 1 : 0)) / total})` }} />
        </div>
        <div class="esp-counts">
          <span data-testid="esp-count">
            {idx + 1} of {total}
          </span>
          <span class="esp-topic">{M.TOPIC_LABEL[entry.topic]}</span>
        </div>
      </div>

      <div class="esp-card">
        <p class="esp-direction">{direction}</p>
        <p class={`esp-prompt${prompt.length > 20 ? ' is-long' : ''}`} lang={q.kind === 'es-en' ? 'es' : 'en'} data-testid="esp-prompt">
          {prompt}
        </p>
      </div>

      {q.kind !== 'type' ? (
        <div class="esp-options" lang={q.kind === 'en-es' ? 'es' : 'en'}>
          {q.options!.map((o, i) => {
            const state = !answered ? '' : i === q.answer ? ' is-right' : i === answered.picked ? ' is-wrong' : ' is-dim'
            return (
              <button type="button" class={`esp-option${state}`} onClick={() => pick(i)} disabled={paused || (!!answered && state === ' is-dim')} data-testid="esp-option">
                {o}
              </button>
            )
          })}
        </div>
      ) : (
        <form
          class="esp-typed"
          onSubmit={(e) => {
            e.preventDefault()
            answered ? next() : submit()
          }}
        >
          <input
            ref={inputRef}
            class={`esp-input${answered ? (answered.ok ? ' is-right' : ' is-wrong') : ''}`}
            type="text"
            lang="es"
            value={typed}
            onInput={(e) => setTyped((e.target as HTMLInputElement).value)}
            readOnly={!!answered || paused}
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck={false}
            enterkeyhint={answered ? 'next' : 'done'}
            placeholder="en español…"
            aria-label="Your answer in Spanish"
            data-testid="esp-input"
          />
          {!answered && (
            <div class="esp-typed-actions">
              <Button variant="ghost" onClick={giveUp} disabled={paused}>
                I don't know
              </Button>
              <Button variant="primary" type="submit" disabled={paused} data-testid="esp-check">
                Check
              </Button>
            </div>
          )}
        </form>
      )}

      <div class="esp-foot">
        {answered && <Feedback entry={entry} answered={answered} kind={q.kind} />}
        {answered && !(answered.ok && q.kind !== 'type') && (
          <Button variant="primary" block onClick={next} data-testid="esp-next">
            {idx === total - 1 ? 'Finish' : 'Next'}
          </Button>
        )}
      </div>
    </div>
  )
}

function Feedback({ entry, answered, kind }: { entry: M.Entry; answered: Answered; kind: M.QuestionKind }) {
  const v = answered.verdict
  let line: string
  if (kind !== 'type') line = answered.ok ? 'Right.' : `${entry.es} = ${entry.en}`
  else if (answered.ok) {
    line =
      v?.note === 'accents'
        ? `Right. Written: ${entry.es}`
        : v?.note === 'article'
          ? `Right. With the article: ${entry.es}`
          : v?.note === 'other-form'
            ? `Right. Also: ${entry.es}`
            : 'Right.'
  } else line = v?.note === 'article' ? `Check the article: ${entry.es}` : `It's ${entry.es}`
  return (
    <p class={`esp-feedback${answered.ok ? ' is-right' : ' is-wrong'}`} lang="es" aria-live="polite" data-testid="esp-feedback">
      {line}
    </p>
  )
}
