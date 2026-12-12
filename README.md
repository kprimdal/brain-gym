# Holding Pattern

Offline puzzles and short drills for the phone. Installable PWA, no network after the first load, everything stored on the device. (Repo name: `brain-gym`; product name: Holding Pattern.)

Stack: Vite 8 + TypeScript (strict) + Preact 11, plain CSS with custom properties, `vite-plugin-pwa` (Workbox, `autoUpdate`), Vitest, Playwright for the smoke test. Node 22.

## Run, build, test

```bash
npm install
npm run dev          # dev server (service worker is not active in dev)
npm run build        # tsc --noEmit + vite build -> dist/
npm run preview      # serve dist/
npm run typecheck    # tsc --noEmit
npm test             # vitest, all src/**/*.test.ts
npm run smoke        # Playwright end-to-end against dist/ (run build first)
node scripts/make-icons.mjs   # re-render PNG icons after editing public/icon.svg
```

`dist/` works from any subpath with no server rewrites: `base: './'`, hash routing, relative manifest `start_url`/`scope`. Copy it anywhere static.

The smoke test (`scripts/smoke.mjs`) serves `dist/` under `/x/y/` at 390x844, pins today's session to sudoku, n-back and arithmetic, plays it, finishes both drills, checks stored results, checks 360x640 for overflow and tap targets, takes screenshots into `screenshots/` (light, dark, small phone, laptop), then goes offline (network emulation and server stopped), reloads, and starts games. It fails on any request outside the app origin and on any page error. Playwright is pinned to 1.63.0 so it uses the cached `chromium-1243` in `~/.cache/ms-playwright`.

## Layout

```
src/
  main.tsx, app.tsx        entry, router switch, tab bar
  theme.css                design tokens (colours, spacing, radii) + base styles
  app.css                  shell and screen styles
  lib/
    types.ts               GameModule, GameProps, GameResult, Category, Level
    registry.ts            game discovery (import.meta.glob), defineGame()
    rng.ts                 seeded PRNG
    storage.ts             the one localStorage document
    progress.ts            stored operations: daily session, results, saves
    session.ts             pure daily picker + swap
    staircase.ts           pure adaptive-difficulty step
    stats.ts, dates.ts     small pure helpers
    hooks.ts               useAppState, useActiveClock
    router.ts              hash routes
  ui/                      Button, IconButton, NumberPad, SquareGrid, Timer,
                           Sheet, HowToSheet, ResultView, icons; ui.css
  screens/                 Today, Games, Stats, Play (the game shell)
  games/<id>/              one folder per game
```

## The game-module contract

A game is a folder `src/games/<id>/` with an `index.ts` or `index.tsx` whose **default export** is a `GameModule`. It is discovered at build time by `import.meta.glob('../games/*/index.{ts,tsx}', { eager: true })` in `src/lib/registry.ts`. **Nothing else is edited to add a game.** It then shows up in Games, Stats and in the daily picker.

```ts
// src/lib/types.ts
type Category = 'logic' | 'numbers' | 'memory' | 'spatial' | 'words'
type GameKind = 'long' | 'drill'        // long: 5-15 min, saved/resumable. drill: 1-3 min.
type Level = 1 | 2 | 3 | 4 | 5

interface GameModule {
  id: string              // must equal the folder name; lowercase a-z0-9 and dashes
  name: string
  category: Category
  kind: GameKind
  description: string     // one line for the games list
  howTo: string           // plain text; blank line between paragraphs
  howToFigures?: HowToFigure[]   // pictures shown above the howTo text; see "How-to pictures"
  Component: FunctionComponent<GameProps>
}

interface GameProps {
  level: Level
  seed: number                            // same seed + level = same puzzle
  paused: boolean                         // true while pause/how-to sheet is up or app hidden
  savedState?: unknown                    // what you last passed to onSaveState (long games, on resume)
  onSaveState?: (state: unknown) => void  // given to long games only; call on every move
  onFinish: (result: GameResult) => void  // call exactly once
}

interface GameResult {
  completed: boolean      // false = gave up / unsolved
  score: number           // 0..1, drives the staircase (clamped by the shell)
  durationMs?: number     // optional, see "Time" below
  mistakes?: number       // shown on the result screen
  summary?: string        // one short line on the result screen
}
```

The registry validates each module (id matches folder, known category and kind, Component is a function, description and howTo present) and logs and skips a bad one instead of breaking the app.

### What the shell does for you (`src/screens/Play.tsx`)

- Intro card with name, level, Start/Resume, and the how-to sheet (opened automatically the first time per game, always available from the top bar).
- Full-screen layout: top bar (back, name, timer, how-to, pause) and a body that is a flex column with a definite height. Your component is mounted inside `.play-body` once the player taps Start. The page never scrolls; your root should be `flex: 1; min-height: 0; display: flex; flex-direction: column`.
- Pause: sets `paused` to true and hides the body (so pausing is not free thinking time). Leaving the app (`visibilitychange`) also pauses.
- Time: the shell measures active (unpaused) time, including time before a resume, and stores that as the play duration. If you pass `durationMs` it is used instead; do that only when your game has a fixed length (both drills pass their fixed length).
- Saving: for `long` games, every `onSaveState(state)` is written to storage with the elapsed time; also on pause, leave and page hide. On resume you get it back as `savedState`. State must be JSON-serialisable. Save everything needed to rebuild the board, including the puzzle itself, so a resume does not depend on the generator staying the same. Drills get no `onSaveState`.
- Give up (long games, from the pause sheet) records `{ completed: false, score: 0 }`.
- On `onFinish`, the shell stores the result, steps the staircase, marks the daily slot done, clears the save and shows the result screen. Games never touch storage for results.

### Minimal example game

```tsx
// src/games/odd-even/index.tsx
import { defineGame } from '../../lib/registry'
import { OddEven } from './OddEven'

export default defineGame({
  id: 'odd-even',
  name: 'Odd or even',
  category: 'numbers',
  kind: 'drill',
  description: 'Tap whether each number is odd or even, 20 times.',
  howTo: `A number appears. Tap Odd or Even.

Twenty numbers. Speed does not count, accuracy does.`,
  Component: OddEven,
})
```

```tsx
// src/games/odd-even/OddEven.tsx
import { useMemo, useState } from 'preact/hooks'
import { createRng } from '../../lib/rng'
import type { GameProps } from '../../lib/types'
import { Button } from '../../ui/Button'
import './odd-even.css'

export function OddEven({ level, seed, paused, onFinish }: GameProps) {
  const numbers = useMemo(() => {
    const rng = createRng(seed)
    return Array.from({ length: 20 }, () => rng.int(1, 10 ** level))
  }, [seed, level])
  const [i, setI] = useState(0)
  const [right, setRight] = useState(0)

  const answer = (odd: boolean) => {
    if (paused) return
    const ok = (numbers[i] % 2 === 1) === odd
    const total = right + (ok ? 1 : 0)
    if (i === numbers.length - 1) {
      onFinish({ completed: true, score: total / numbers.length, mistakes: numbers.length - total, summary: `${total} of 20 right.` })
    } else {
      setRight(total)
      setI(i + 1)
    }
  }

  return (
    <div class="oe">
      <p class="oe-number">{numbers[i]}</p>
      <div class="oe-buttons">
        <Button size="md" onClick={() => answer(true)}>Odd</Button>
        <Button size="md" onClick={() => answer(false)}>Even</Button>
      </div>
    </div>
  )
}
```

```css
/* src/games/odd-even/odd-even.css: prefix every class with the game's short name */
.oe { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 24px; padding: 16px; }
.oe-number { text-align: center; font-family: var(--font-num); font-size: 3rem; }
.oe-buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
```

That is all. No test or shared file needs updating; the registry and picker tests are written to keep passing as games are added.

## Rules for adding a game

1. Create only files inside `src/games/<id>/`. Do not edit shared files (`src/lib`, `src/ui`, `src/screens`, `theme.css`, `app.css`, config). If a shared piece is missing, build it inside your folder; propose promoting it later.
2. `id` equals the folder name. Default-export via `defineGame({...})`.
3. Every random choice goes through `createRng(seed)` (or an `Rng` passed in). Never `Math.random()` in game logic. Same seed + level must give the same puzzle; write the generator as a pure function `(level, rng) => puzzle` so it is testable.
4. Levels 1..5 must cover a real range. The staircase raises the level after two scores >= 0.85 in a row and lowers it after two < 0.5, so tune scoring so a good, not perfect, game at the right level lands around 0.7-0.9.
5. Respect `paused`: stop timers and ignore input. Use `useActiveClock(paused, tickMs)` from `lib/hooks.ts` for countdowns and pacing instead of raw `setTimeout` chains; then pause works for free.
6. `long` games: call `onSaveState` on every move with full JSON state (including the puzzle) and restore from `savedState`. Heavy generation (more than about 100 ms on a laptop) goes in a Web Worker (`new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })`, see `games/sudoku/Sudoku.tsx`) with a short "Preparing" state and a main-thread fallback.
7. Layout: fit a 360x640 screen with no scroll, all tap targets at least 44px (`--tap` is 48px). Use `SquareGrid` for boards. Use only the tokens in `theme.css` for colour so light and dark both work; `var(--cat-color)` is your category colour.
8. No network, no audio (plane), no external assets. Anything visual is CSS or inline SVG.
9. CSS lives next to the game, imported from the component, every class prefixed with a short game prefix (`.sd-`, `.ar-`, `.nb-`).
10. Add `src/games/<id>/<id>.test.ts`: generator determinism, valid/whole/solvable output at every level, scoring. Run `npm run typecheck && npm test && npm run build && npm run smoke` before committing. The smoke test pins today's session to the phase 1 games, so it keeps passing as games are added; it does not exercise your game, so check yours by hand or with your own script.

## Shared pieces

### `lib/rng.ts`
- `createRng(seed): Rng` (mulberry32). `rng.next()` float in [0,1); `int(min, max)` inclusive; `chance(p)`; `pick(arr)`; `shuffle(arr)` returns a copy; `weightedIndex(weights)`; `fork()` gives an independent derived stream.
- `hashString(text)`: stable 32-bit hash, for deriving seeds from strings.
- `randomSeed()`: non-deterministic seed (free play only).

### `lib/hooks.ts`
- `useActiveClock(paused, tickMs = 250, startAt = 0, running = true)` returns `{ elapsed, now() }`. `elapsed` re-renders every tick; `now()` reads the exact value. Stops while paused.
- `useAppState()`: re-renders on storage changes (screens only).

### `lib/storage.ts`
One localStorage key, `holding-pattern:v1`, holding `{ version, results, levels, daily, inProgress, seenHowTo, gameData }`. Read with `getState()`, write with `updateState(draft => { ... })` (you get a deep copy to mutate). Games normally do not need storage at all; for small per-game data (personal bests) use `getGameData(id)` / `setGameData(id, value)`. Changing the schema: bump `SCHEMA_VERSION` and add a step in `migrate()`.

### `ui/`
- `Button` (`variant` primary | secondary | ghost, `size` md 48px | sm 44px, `block`, `active` for toggles), `IconButton` (44px square, requires `label`).
- `NumberPad({ keys, columns, onPress })`: keys are `{ key, label?, badge?, disabled?, tone?, ariaLabel? }`; fires on pointerdown for speed. `phoneKeys({ enter? })` gives 1-9 / back 0 enter.
- `SquareGrid({ size, renderCell, class?, label? })`: n x n board that fills the largest square fitting its container (container query units). Its wrapper `.sqgrid-fit` is `flex: 1`; give the parent a definite height.
- `Timer({ ms })`, `Sheet({ open, title, onClose })`, `HowToSheet`, `HowToText`, `HowToFigures`, `ResultView`, and stroke icons in `icons.tsx`.

### How-to pictures
A game explains its rule with small worked examples, not only text. Put them in `src/games/<id>/howto.tsx` and pass them as `howToFigures`:

```tsx
import type { HowToFigure } from '../../lib/types'

function RunSum() {
  return (
    <svg class="hf" viewBox="0 0 320 96" role="img" aria-label="A clue of 4 with a run holding 1 and 3">
      <rect class="hf-cell" x="136" y="24" width="48" height="48" />
      <text class="hf-text" x="160" y="48" font-size="22">1</text>
    </svg>
  )
}
export const figures: HowToFigure[] = [{ Figure: RunSum, caption: 'The clue is the sum of the white cells in its run.' }]
```

- One rule per picture, 1 to 3 pictures per game, the core rule first. Draw the game's own board, with an example that is correct.
- Inline SVG, `viewBox` about 320 wide, text `font-size` 11 or more, `role="img"` and an `aria-label`. Static: no animation or state.
- Colour only through the shared classes in `ui.css` (section "How-to pictures"): cells `.hf-cell -soft -hi -on -ink -bad`, lines `.hf-frame .hf-line .hf-line-accent .hf-line-soft .hf-dash .hf-dot`, text `.hf-text -soft -accent -on -bad -ok`, marks `.hf-ok .hf-bad`. They follow light and dark by themselves.
- Words stay out of the SVG; the caption carries the sentence.
- Check them with `node scripts/howto-shots.mjs http://localhost:<port>/ <out-dir> [gameId ...]` against a running `npx vite --port <port>`. It writes one PNG of the how-to sheet per game, light and dark.

### `theme.css` tokens
`--bg --surface --surface-2 --surface-3 --ink --ink-2 --ink-3 --line --line-strong --accent --accent-ink --accent-soft --accent-softer --ok --danger --danger-soft`, category colours `--cat-logic` ... `--cat-words` (and `--cat-color` under any `[data-cat]`), `--font --font-num --radius --radius-sm --gap --pad --tap --bar-h`, safe areas `--safe-top/bottom/left/right`. Dark values switch automatically with `prefers-color-scheme`.

## How the app decides things

- **Daily session** (`lib/session.ts`, `lib/progress.ts`): one `long` and two `drill` games, each from a different category when possible. Seeded by the date. Category weight = `1 / (1 + plays in the 7 days before today)`, split evenly among that category's games, so a category with many games is not favoured. Today's plays do not change today's pick. The pick is stored on first view of the day. Each slot can be swapped once for another game of the same kind (preferring a category not already in the session); the Swap button only appears when an alternative exists. Each slot has its own seed from date + slot + game. An unfinished daily long puzzle from an earlier day becomes a free-play save for that game.
- **Staircase** (`lib/staircase.ts`): per game, levels 1..5, start at 1. Two consecutive scores >= 0.85 raise the level; two consecutive < 0.5 lower it; anything in between resets both streaks. Only results played at the game's current level move it (free play at another level is practice).
- **Stats**: minutes per category over 7 and 30 days, days played, current level per game.

## Games in phase 1

| id | category | kind | notes |
|---|---|---|---|
| `sudoku` | logic | long | Generator with 180° symmetry. A clue is removed only if a human-style solver limited to the level's techniques can still finish, which also proves uniqueness; the result must need exactly that level. Tiers: 1 singles; 2 locked candidates (pointing, box-line); 3 naked/hidden pairs and triples; 4 X-wing, XY-wing, quads; 5 swordfish, XYZ-wing, simple colouring. Never needs guessing. Clue floors 36/30/26 for levels 1-3. Generated in a Web Worker. Score: 1 - 0.08 per mistake (mistakes count only while Check is on) - up to 0.25 for taking up to twice the target time (6/9/12/15/18 min). |
| `arithmetic` | numbers | drill | 90 s. L1 single-digit ±; L2 two-digit ± and single-digit ×; L3 tables to 12, whole division, two-digit ±; L4 two-digit × one-digit, two-digit quotients, three-digit ±; L5 two-digit × two-digit and mixed chains with precedence. Answers are whole and never negative. Auto-checks once the answer's digit count is typed. Score = min(1, correct / target) × accuracy, targets 30/22/18/14/10. |
| `nback` | memory | drill | Position n-back on 3x3, 25 trials (26 at L5), 30% matches, no accidental matches. L1-3: 1/2/3-back at 2.5 s; L4: 3-back at 1.9 s; L5: 4-back. Score = (hits - false alarms) / matches. |
