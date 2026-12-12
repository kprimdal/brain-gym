import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { dayKey, formatDuration } from '../lib/dates'
import { useActiveClock } from '../lib/hooks'
import {
  currentLevel,
  ensureDailySession,
  getProgress,
  markHowToSeen,
  recordResult,
  saveProgress,
  type RecordOutcome,
  type Run,
} from '../lib/progress'
import { getGame } from '../lib/registry'
import { randomSeed } from '../lib/rng'
import { navigate, type Route } from '../lib/router'
import { getState, type InProgress } from '../lib/storage'
import { CATEGORY_LABEL, type GameModule, type GameResult, type Level } from '../lib/types'
import { Button, IconButton } from '../ui/Button'
import { HowToSheet } from '../ui/HowTo'
import { BackIcon, HelpIcon, PauseIcon } from '../ui/icons'
import { ResultView } from '../ui/ResultView'
import { Sheet } from '../ui/Sheet'
import { Timer } from '../ui/Timer'

interface Setup {
  game: GameModule
  run: Run
  level: Level
  seed: number
  saved?: InProgress
  home: string
}

function toLevel(n: number | undefined, fallback: Level): Level {
  return n && n >= 1 && n <= 5 ? (Math.round(n) as Level) : fallback
}

function resolve(route: Route, day: string): Setup | null {
  if (route.name === 'play-daily') {
    const slot = ensureDailySession(day).slots[route.slot]
    const game = slot && getGame(slot.gameId)
    if (!slot || !game) return null
    if (slot.done) {
      // Already done today: replay as free play so the daily record stays intact.
      return { game, run: { mode: 'free', gameId: game.id }, level: currentLevel(game.id), seed: randomSeed(), home: '#/' }
    }
    const run: Run = { mode: 'daily', day, slot: route.slot }
    const saved = getProgress(run)
    return { game, run, level: saved?.level ?? currentLevel(game.id), seed: saved?.seed ?? slot.seed, saved, home: '#/' }
  }
  if (route.name === 'play-free') {
    const game = getGame(route.gameId)
    if (!game) return null
    const run: Run = { mode: 'free', gameId: game.id }
    const saved = route.resume ? getProgress(run) : undefined
    return {
      game,
      run,
      level: saved?.level ?? toLevel(route.level, currentLevel(game.id)),
      seed: saved?.seed ?? route.seed ?? randomSeed(),
      saved,
      home: '#/games',
    }
  }
  return null
}

type Phase = 'intro' | 'playing' | 'result'

export function Play({ route }: { route: Route }) {
  const day = useMemo(() => dayKey(), [])
  const setup = useMemo(() => resolve(route, day), [])
  if (!setup) {
    return (
      <div class="play-missing">
        <p>That game is not available.</p>
        <Button onClick={() => navigate('#/', true)}>Back to today</Button>
      </div>
    )
  }
  return <PlayRun setup={setup} day={day} />
}

function PlayRun({ setup, day }: { setup: Setup; day: string }) {
  const { game, run, level, seed, saved, home } = setup
  const isLong = game.kind === 'long'
  const [phase, setPhase] = useState<Phase>('intro')
  const [paused, setPaused] = useState(false)
  const [howTo, setHowTo] = useState(() => !getState().seenHowTo[game.id])
  const [confirmGiveUp, setConfirmGiveUp] = useState(false)
  const [outcome, setOutcome] = useState<{ result: GameResult; rec: RecordOutcome } | null>(null)

  const frozen = phase !== 'playing' || paused || howTo
  const clock = useActiveClock(frozen, 500, saved?.elapsedMs ?? 0, phase === 'playing')
  const clockRef = useRef(clock)
  clockRef.current = clock

  const lastState = useRef<unknown>(saved?.state)
  const touched = useRef(false)
  const finished = useRef(false)

  const persist = useCallback(() => {
    if (!isLong || finished.current || !touched.current) return
    saveProgress(run, {
      gameId: game.id,
      level,
      seed,
      state: lastState.current,
      elapsedMs: Math.round(clockRef.current.now()),
      updatedAt: Date.now(),
    })
  }, [])

  const onSaveState = useCallback((state: unknown) => {
    lastState.current = state
    touched.current = true
    persist()
  }, [])

  const finish = useCallback((result: GameResult) => {
    if (finished.current) return
    finished.current = true
    const duration = result.durationMs ?? clockRef.current.now()
    const rec = recordResult(run, game, level, result, duration)
    setOutcome({ result, rec })
    setPhase('result')
  }, [])

  // Pause when the app is hidden (phone locked, cabin crew), and save.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        persist()
        setPaused(true)
      }
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', persist)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', persist)
      persist()
    }
  }, [])

  useEffect(() => {
    if (paused) persist()
  }, [paused])

  const closeHowTo = () => {
    markHowToSeen(game.id)
    setHowTo(false)
  }
  const leave = () => {
    persist()
    navigate(home, true)
  }
  const start = () => {
    if (isLong && saved) touched.current = true
    setPhase('playing')
  }
  const giveUp = () => {
    setPaused(false)
    finish({ completed: false, score: 0 })
  }

  const Component = game.Component

  if (phase === 'result' && outcome) {
    return <Result setup={setup} day={day} outcome={outcome} />
  }

  if (phase === 'intro') {
    return (
      <div class="play-intro" data-cat={game.category}>
        <div class="intro-top">
          <IconButton label="Back" onClick={() => navigate(home, true)}>
            <BackIcon />
          </IconButton>
        </div>
        <div class="intro-body">
          <p class="eyebrow">
            <span class="cat-dot" /> {CATEGORY_LABEL[game.category]} · {isLong ? 'Puzzle' : 'Drill'}
          </p>
          <h1 class="intro-title">{game.name}</h1>
          <p class="muted">{game.description}</p>
          <p class="intro-level">
            Level {level}
            {saved && <span class="muted"> · saved game, {formatDuration(saved.elapsedMs)} played</span>}
          </p>
          <div class="intro-actions">
            <Button variant="primary" block onClick={start} data-testid="start">
              {saved ? 'Resume' : 'Start'}
            </Button>
            <Button block onClick={() => setHowTo(true)}>
              How to play
            </Button>
          </div>
        </div>
        <HowToSheet open={howTo} title={game.name} text={game.howTo} figures={game.howToFigures} onClose={closeHowTo} />
      </div>
    )
  }

  return (
    <div class="play" data-game={game.id} data-cat={game.category}>
      <header class="topbar">
        <IconButton label={isLong ? 'Save and leave' : 'Leave'} onClick={leave}>
          <BackIcon />
        </IconButton>
        <span class="topbar-title">{game.name}</span>
        <Timer ms={clock.elapsed} />
        <IconButton label="How to play" onClick={() => setHowTo(true)}>
          <HelpIcon />
        </IconButton>
        <IconButton label="Pause" onClick={() => setPaused(true)} data-testid="pause">
          <PauseIcon />
        </IconButton>
      </header>
      <main class={paused ? 'play-body is-paused' : 'play-body'}>
        <Component
          level={level}
          seed={seed}
          paused={frozen}
          savedState={saved?.state}
          onSaveState={isLong ? onSaveState : undefined}
          onFinish={finish}
        />
      </main>
      <Sheet
        open={paused}
        title="Paused"
        onClose={() => {
          setConfirmGiveUp(false)
          setPaused(false)
        }}
      >
        <p class="muted">
          {game.name} · Level {level} · {formatDuration(clock.elapsed)}
        </p>
        <Button variant="primary" block onClick={() => setPaused(false)}>
          Resume
        </Button>
        <Button block onClick={leave}>
          {isLong ? 'Save and leave' : 'Leave without saving'}
        </Button>
        {isLong && (
          <Button variant="ghost" block onClick={() => (confirmGiveUp ? giveUp() : setConfirmGiveUp(true))}>
            {confirmGiveUp ? 'Tap again to give up' : 'Give up'}
          </Button>
        )}
      </Sheet>
      <HowToSheet open={howTo} title={game.name} text={game.howTo} figures={game.howToFigures} onClose={closeHowTo} />
    </div>
  )
}

function Result({ setup, day, outcome }: { setup: Setup; day: string; outcome: { result: GameResult; rec: RecordOutcome } }) {
  const { game, run, level, home } = setup
  const { result, rec } = outcome
  const session = getState().daily[day]
  // The next unfinished slot after this one (wrapping), so drills follow each other.
  let nextSlot = -1
  if (run.mode === 'daily' && session) {
    const n = session.slots.length
    for (let k = 1; k < n && nextSlot < 0; k++) {
      const j = (run.slot + k) % n
      if (!session.slots[j].done) nextSlot = j
    }
  }
  const nextGame = nextSlot >= 0 ? getGame(session!.slots[nextSlot].gameId) : undefined
  const note =
    rec.change === 1
      ? `Moving up: level ${rec.levelAfter} next time.`
      : rec.change === -1
        ? `Easing off: level ${rec.levelAfter} next time.`
        : undefined

  return (
    <div class="play-result" data-cat={game.category}>
      <ResultView
        title={result.completed ? 'Done' : 'Stopped'}
        gameName={game.name}
        level={level}
        score={rec.record.score}
        durationMs={rec.record.durationMs}
        mistakes={result.mistakes}
        summary={result.summary}
        note={note}
      >
        {nextGame ? (
          <Button variant="primary" block onClick={() => navigate(`#/play/daily/${nextSlot}`, true)}>
            Next: {nextGame.name}
          </Button>
        ) : run.mode === 'free' ? (
          <Button variant="primary" block onClick={() => navigate(`#/play/free/${game.id}?level=${level}&seed=${randomSeed()}`, true)}>
            Play again
          </Button>
        ) : null}
        <Button variant={nextGame || run.mode === 'free' ? 'secondary' : 'primary'} block onClick={() => navigate(home, true)}>
          {home === '#/' ? 'Back to today' : 'Back to games'}
        </Button>
      </ResultView>
    </div>
  )
}
