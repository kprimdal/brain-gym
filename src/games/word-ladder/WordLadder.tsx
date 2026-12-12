import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { useActiveClock } from '../../lib/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import { UndoIcon } from '../../ui/icons'
import { NumberPad, type PadKey } from '../../ui/NumberPad'
import type { Lexicon } from './engine'
import { generateLadders } from './generator'
import { loadLexicon } from './lexicon'
import * as M from './model'
import './word-ladder.css'

const KEYS: PadKey[] = 'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => ({ key: c, label: c.toUpperCase() }))

const MESSAGES: Record<string, string> = {
  invalid: 'Not in the word list.',
  used: 'Already on the ladder.',
  pick: 'Tap the letter you want to change.',
}

export function WordLadder(props: GameProps) {
  const [lex, setLex] = useState<Lexicon | null>(null)
  const [failed, setFailed] = useState(false)
  const [initial, setInitial] = useState<M.LadderState | null>(() => (M.isState(props.savedState) ? props.savedState : null))

  useEffect(() => {
    let live = true
    loadLexicon()
      .then((l) => {
        if (!live) return
        // Paint "Preparing" first; generation takes a few tens of ms.
        setTimeout(() => {
          if (!live) return
          if (!initial) setInitial(M.newState(props.level, generateLadders(props.level, createRng(props.seed), l)))
          setLex(l)
        }, 0)
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  if (failed) return <div class="wl-wait">Could not load the word list. Reload the app and try again.</div>
  if (!lex || !initial) {
    return (
      <div class="wl-wait" role="status">
        <span class="wl-spinner" aria-hidden="true" />
        Preparing ladders…
      </div>
    )
  }
  return <Board {...props} lex={lex} initial={initial} />
}

function Board({ lex, initial, paused, onSaveState, onFinish }: GameProps & { lex: Lexicon; initial: M.LadderState }) {
  const [s, setS] = useState(initial)
  const [sel, setSel] = useState<number | null>(null)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [shake, setShake] = useState(0)
  const [confirmShow, setConfirmShow] = useState(false)
  const clock = useActiveClock(paused, 1000, initial.elapsedMs)
  const finished = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  const i = s.idx
  const ladder = s.ladders[i]
  const status = s.status[i]
  const chain = s.chains[i]
  const cur = M.currentWord(s)

  const commit = (next: M.LadderState) => {
    next = { ...next, elapsedMs: Math.round(clock.now()) }
    setS(next)
    onSaveState?.(next)
    return next
  }

  const press = (letter: string) => {
    if (paused || status !== 'play') return
    if (sel === null) return setMsg({ text: MESSAGES.pick })
    const { state, result } = M.move(s, lex, sel, letter)
    if (result === 'same') return
    if (result === 'invalid' || result === 'used') {
      if (result === 'invalid') commit(state)
      setShake((n) => n + 1)
      return setMsg({ text: MESSAGES[result], bad: true })
    }
    commit(state)
    setSel(null)
    setMsg(result === 'solved' ? null : { text: `${M.moves(state)} move${M.moves(state) === 1 ? '' : 's'}, par ${ladder.par}.` })
  }

  const doUndo = () => {
    if (paused || status !== 'play' || !chain.length) return
    commit(M.undo(s))
    setSel(null)
    setMsg(null)
  }

  const doHint = () => {
    if (paused || status !== 'play') return
    const { state, result } = M.hint(s, lex)
    if (result === 'same') return
    commit(state)
    setSel(null)
    setMsg(result === 'solved' ? null : { text: `Hint: ${M.currentWord(state).toUpperCase()}.` })
  }

  const doReveal = () => {
    if (paused || status !== 'play') return
    if (!confirmShow) return setConfirmShow(true)
    setConfirmShow(false)
    commit(M.reveal(s))
    setSel(null)
    setMsg(null)
  }

  const doNext = () => {
    if (paused || status === 'play') return
    if (M.allDone(s) && i === s.ladders.length - 1) return finish(s)
    commit(M.nextLadder(s))
    setMsg(null)
  }

  const finish = (st: M.LadderState) => {
    if (finished.current) return
    finished.current = true
    const parts = st.ladders.map((l, j) => (st.status[j] === 'solved' ? `${M.moves(st, j)}/${l.par}` : 'shown'))
    const hints = st.hints.reduce((a, b) => a + b, 0)
    const bad = st.bad.reduce((a, b) => a + b, 0)
    onFinish({
      completed: st.status.some((x) => x === 'solved'),
      score: M.score(st),
      mistakes: bad,
      summary: `Moves against par: ${parts.join(', ')}.${hints ? ` ${hints} hint${hints === 1 ? '' : 's'}.` : ''}`,
    })
  }

  // Keep the newest rung in view.
  useLayoutEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chain.length, i])

  // Laptop keyboard: letters change the selected letter, arrows move, Backspace undoes, Enter continues.
  const live = useRef({ press, doUndo, doNext, sel, cur, status, paused })
  live.current = { press, doUndo, doNext, sel, cur, status, paused }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const L = live.current
      if (L.paused || e.altKey || e.metaKey || e.ctrlKey) return
      const k = e.key
      if (/^[a-zA-Z]$/.test(k)) L.press(k.toLowerCase())
      else if (k === 'Backspace') L.doUndo()
      else if (k === 'Enter') L.doNext()
      else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        e.preventDefault()
        const n = L.cur.length
        const base = L.sel ?? (k === 'ArrowLeft' ? 0 : n - 1)
        setSel((base + (k === 'ArrowLeft' ? n - 1 : 1)) % n)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const rows = [ladder.start, ...chain]
  const solvedNow = status === 'solved'
  // When solved, the end word is the last rung; do not draw it twice.
  const listRows = solvedNow ? rows.slice(0, -1) : rows
  const last = listRows.length - 1

  return (
    <div class="wl" data-testid="wl">
      <div class="wl-head">
        <div class="wl-dots" aria-label={`Ladder ${i + 1} of ${s.ladders.length}`}>
          {s.ladders.map((_, j) => (
            <span class={`wl-dot${j === i ? ' is-here' : ''}${s.status[j] === 'solved' ? ' is-solved' : ''}${s.status[j] === 'revealed' ? ' is-shown' : ''}`} />
          ))}
        </div>
        <span class="wl-count" data-testid="wl-count">
          {M.moves(s)} {M.moves(s) === 1 ? 'move' : 'moves'} · par {ladder.par}
        </span>
      </div>

      <div class="wl-board">
        <div class="wl-list" ref={listRef}>
          {listRows.map((w, r) => (
            <Rung
              key={`${i}-${r}`}
              word={w}
              prev={r > 0 ? listRows[r - 1] : undefined}
              kind={r === 0 ? 'start' : 'step'}
              active={status === 'play' && r === last}
              sel={sel}
              shake={r === last ? shake : 0}
              onPick={(p) => {
                if (paused) return
                setSel(p === sel ? null : p)
                setMsg(null)
              }}
            />
          ))}
        </div>
        <div class="wl-gap" aria-hidden="true">
          {status === 'play' ? <span class="wl-gap-line" /> : null}
        </div>
        <Rung word={ladder.end} prev={solvedNow ? listRows[last] : undefined} kind="end" active={false} sel={null} shake={0} />
      </div>

      <p class={`wl-msg${msg?.bad ? ' is-bad' : ''}`} aria-live="polite">
        {status === 'solved'
          ? s.hints[i]
            ? `Solved in ${M.moves(s)} with ${s.hints[i]} hint${s.hints[i] === 1 ? '' : 's'}. Par ${ladder.par}.`
            : M.moves(s) <= ladder.par
              ? `Solved in ${M.moves(s)}, the shortest possible.`
              : `Solved in ${M.moves(s)}. The shortest is ${ladder.par}.`
          : status === 'revealed'
            ? `A shortest ladder: ${ladder.par} moves.`
            : (msg?.text ?? (sel === null ? MESSAGES.pick : 'Now tap the new letter.'))}
      </p>

      {status === 'play' ? (
        <>
          <div class="wl-tools">
            <Button size="sm" variant="secondary" onClick={doUndo} disabled={!chain.length || paused}>
              <UndoIcon /> Undo
            </Button>
            <Button size="sm" variant="secondary" onClick={doHint} disabled={paused} data-testid="wl-hint">
              Hint
            </Button>
            <Button size="sm" variant={confirmShow ? 'secondary' : 'ghost'} onClick={doReveal} disabled={paused} onBlur={() => setConfirmShow(false)}>
              {confirmShow ? 'Show it?' : 'Show'}
            </Button>
          </div>
          <NumberPad keys={KEYS} columns={7} onPress={press} class="wl-pad" disabled={paused} />
        </>
      ) : (
        <div class="wl-done">
          <Button variant="primary" block onClick={doNext} data-testid="wl-next">
            {i === s.ladders.length - 1 ? 'Finish' : 'Next ladder'}
          </Button>
        </div>
      )}
    </div>
  )
}

function Rung(props: {
  word: string
  prev?: string
  kind: 'start' | 'step' | 'end'
  active: boolean
  sel: number | null
  shake: number
  onPick?: (pos: number) => void
}) {
  const { word, prev, kind, active, sel, shake, onPick } = props
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!shake || !ref.current) return
    const el = ref.current
    el.classList.remove('is-shaking')
    void el.offsetWidth
    el.classList.add('is-shaking')
  }, [shake])
  return (
    <div ref={ref} class={`wl-rung is-${kind}${active ? ' is-active' : ''}`} data-word={word}>
      {word.split('').map((c, p) =>
        active ? (
          <button
            type="button"
            class={`wl-cell${sel === p ? ' is-sel' : ''}${prev && prev[p] !== c ? ' is-changed' : ''}`}
            aria-label={`Change letter ${p + 1}, ${c.toUpperCase()}`}
            aria-pressed={sel === p}
            onClick={() => onPick?.(p)}
          >
            {c.toUpperCase()}
          </button>
        ) : (
          <span class={`wl-cell${prev && prev[p] !== c ? ' is-changed' : ''}`}>{c.toUpperCase()}</span>
        ),
      )}
    </div>
  )
}
