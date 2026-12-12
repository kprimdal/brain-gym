// End-to-end smoke test against the production build.
//
//   npm run build && npm run smoke
//
// Serves dist/ from a SUBPATH (/x/y/) at a 390x844 phone viewport, plays the
// daily session (moves in every game, finishes both drills), checks results
// are stored, takes light and dark screenshots into screenshots/, then goes
// offline (network emulation AND server shut down), reloads and starts a game.
// Exits non-zero on any failure.

import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile, mkdir, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const SHOTS = join(ROOT, 'screenshots')
const SUBPATH = '/x/y/'
const STORAGE_KEY = 'holding-pattern:v1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

async function serve() {
  await stat(join(DIST, 'index.html')).catch(() => {
    throw new Error('dist/ not found: run `npm run build` first')
  })
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    if (!url.pathname.startsWith(SUBPATH)) {
      res.writeHead(404).end('outside subpath')
      return
    }
    let rel = decodeURIComponent(url.pathname.slice(SUBPATH.length)) || 'index.html'
    const file = normalize(join(DIST, rel))
    if (!file.startsWith(DIST)) return res.writeHead(403).end()
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
      res.end(body)
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return server
}

const log = (...a) => console.log('·', ...a)
const checks = []
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  console.log(ok ? '  ✓' : '  ✗', name, detail)
  if (!ok) throw new Error(`check failed: ${name} ${detail}`)
}

function evaluate(text) {
  const js = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  if (!/^[\d\s+\-*/()]+$/.test(js)) throw new Error(`unexpected problem text: ${text}`)
  return Function(`return (${js})`)()
}

async function main() {
  await mkdir(SHOTS, { recursive: true })
  const server = await serve()
  const port = server.address().port
  const origin = `http://127.0.0.1:${port}`
  const BASE = `${origin}${SUBPATH}`
  log('serving dist at', BASE)

  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    colorScheme: 'light',
  })
  const page = await context.newPage()
  const errors = []
  const foreign = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  context.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) foreign.push(u)
  })

  const shot = async (name) => {
    await page.waitForTimeout(150)
    await page.screenshot({ path: join(SHOTS, `${name}.png`) })
    log('screenshot', `screenshots/${name}.png`)
  }
  const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), STORAGE_KEY)
  const closeHowToIfOpen = async () => {
    const got = page.getByRole('button', { name: 'Got it' })
    if (await got.isVisible().catch(() => false)) await got.click()
  }

  // Fake clock so drills can be fast-forwarded; time still flows normally.
  await page.clock.install()

  // 1. Load and service worker
  await page.goto(BASE)
  await page.waitForSelector('[data-testid=slot-0]')
  check('app loads from subpath', true, page.url())
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 })
  check('service worker active and controlling', true)
  // Pin today's session to the phase 1 games so this script stays valid as games are added.
  const pinned = await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k))
    const day = Object.keys(s.daily)[0]
    const ids = ['sudoku', 'nback', 'arithmetic']
    s.daily[day].slots = ids.map((gameId, i) => ({ kind: i === 0 ? 'long' : 'drill', gameId, seed: 1000 + i, swapped: false, done: false }))
    localStorage.setItem(k, JSON.stringify(s))
    return s.daily[day].slots.map((x) => x.gameId).join()
  }, STORAGE_KEY)
  log('pinned daily session', pinned)
  await page.reload()
  await page.waitForSelector('[data-testid=slot-0]')
  const slotGames = await page.$$eval('.session-item', (els) => els.map((e) => e.querySelector('.session-name').textContent))
  check('daily session has three games', slotGames.length === 3, slotGames.join(', '))
  await shot('today-light')

  // 2. Sudoku (slot 0): a few moves, leave, check saved
  await page.click('[data-testid=slot-0] a')
  await page.waitForSelector('.play-intro')
  await page.waitForSelector('.sheet')
  await shot('howto-sudoku-light')
  await closeHowToIfOpen()
  await shot('intro-sudoku-light')
  await page.click('[data-testid=start]')
  await page.waitForSelector('.sd-cell', { timeout: 15000 })
  const empties = await page.$$eval('.sd-cell', (els) =>
    els.filter((e) => !e.classList.contains('is-given')).map((e) => Number(e.dataset.cell)),
  )
  check('sudoku grid rendered', empties.length > 30, `${81 - empties.length} givens`)
  await page.click(`[data-cell="${empties[0]}"]`)
  await page.click('.sd-pad [data-key="5"]')
  await page.click(`[data-cell="${empties[1]}"]`)
  await page.click('.sd-pad [data-key="3"]')
  await page.click('[data-testid=notes]')
  await page.click(`[data-cell="${empties[2]}"]`)
  await page.click('.sd-pad [data-key="1"]')
  await page.click('.sd-pad [data-key="2"]')
  await page.click('.sd-pad [data-key="7"]')
  await page.click('[data-testid=notes]')
  await page.click(`[data-cell="${empties[3]}"]`)
  await page.click('.sd-pad [data-key="9"]')
  await page.getByRole('button', { name: 'Undo' }).click()
  const cell0 = await page.textContent(`[data-cell="${empties[0]}"]`)
  const cell3 = await page.textContent(`[data-cell="${empties[3]}"]`)
  check('sudoku moves and undo work', cell0 === '5' && cell3 === '', `cell0=${cell0} cell3=${JSON.stringify(cell3)}`)
  await page.click(`[data-cell="${empties[0]}"]`)
  await shot('game-sudoku-light')
  await page.getByRole('button', { name: 'Pause' }).click()
  await shot('pause-light')
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.getByRole('button', { name: 'Save and leave' }).first().click()
  await page.waitForSelector('[data-testid=slot-0]')
  let st = await stored()
  const savedKey = Object.keys(st.inProgress).find((k) => k.startsWith('daily:') && k.endsWith(':0'))
  check('sudoku progress saved', !!savedKey && st.inProgress[savedKey].state.values[empties[0]] === 5, savedKey)
  check('today shows resume', (await page.textContent('[data-testid=slot-0]')).includes('Resume'))

  // 3. Both drills, via the daily session
  async function playDrill(slot) {
    if (slot === 1) await page.click(`[data-testid=slot-${slot}] a`)
    await page.waitForSelector('.play-intro')
    await closeHowToIfOpen()
    await page.click('[data-testid=start]')
    await page.waitForSelector('.play')
    const game = await page.getAttribute('.play', 'data-game')
    if (game === 'arithmetic') {
      for (let i = 0; i < 6; i++) {
        const text = await page.textContent('[data-testid=ar-problem]')
        const answer = String(evaluate(text))
        for (const d of answer) await page.click(`.ar-pad [data-key="${d}"]`)
        await page.waitForFunction((t) => document.querySelector('[data-testid=ar-problem]').textContent !== t, text)
      }
      // One deliberate wrong answer.
      const text = await page.textContent('[data-testid=ar-problem]')
      const ans = String(evaluate(text))
      const wrong = ans.slice(0, -1) + ((Number(ans.at(-1)) + 1) % 10)
      for (const d of wrong) await page.click(`.ar-pad [data-key="${d}"]`)
      await page.waitForSelector('.ar-answer.is-wrong')
      await shot('game-arithmetic-light')
      const correct = await page.textContent('[data-testid=ar-correct]')
      check('arithmetic answers counted', correct.startsWith('6 '), correct)
      await page.clock.fastForward('01:32')
    } else if (game === 'nback') {
      await page.waitForFunction(() => /^[3-9] \//.test(document.querySelector('[data-testid=nb-trial]').textContent), null, { timeout: 20000 })
      await page.click('[data-testid=nb-match]')
      await page.waitForSelector('[data-lit]', { timeout: 5000 })
      await shot('game-nback-light')
      await page.clock.fastForward('01:20')
    } else {
      throw new Error(`unexpected drill ${game}`)
    }
    await page.waitForSelector('[data-testid=result-score]', { timeout: 10000 })
    await shot(`result-${game}-light`)
    st = await stored()
    const rec = st.results.find((r) => r.gameId === game)
    check(`${game} result stored`, !!rec && rec.mode === 'daily', rec ? `score=${rec.score.toFixed(2)} duration=${rec.durationMs}ms` : '')
    return game
  }
  const first = await playDrill(1)
  // The result screen offers the next slot directly.
  await page.getByRole('button', { name: /^Next: / }).click()
  const second = await playDrill(2)
  check('both drills finished', new Set([first, second]).size === 2, `${first}, ${second}`)
  await page.getByRole('button', { name: 'Back to today' }).click()
  await page.waitForSelector('[data-testid=slot-0]')
  st = await stored()
  const today = Object.values(st.daily)[0]
  check('daily slots marked done', today.slots[1].done && today.slots[2].done && !today.slots[0].done)
  await shot('today-progress-light')

  // 4. Resume sudoku and check the board came back
  await page.click('[data-testid=slot-0] a')
  await page.waitForSelector('.play-intro')
  check('intro offers resume', (await page.textContent('[data-testid=start]')) === 'Resume')
  await page.click('[data-testid=start]')
  await page.waitForSelector('.sd-cell')
  check('sudoku resumed with moves intact', (await page.textContent(`[data-cell="${empties[0]}"]`)) === '5')
  await page.getByRole('button', { name: 'Save and leave' }).first().click()

  // 5. Games and Stats
  await page.click('a[href="#/games"]')
  await page.waitForSelector('[data-testid=game-sudoku]')
  await shot('games-light')
  await page.click('[data-testid=game-sudoku] .game-head')
  await shot('games-open-light')
  await page.click('a[href="#/stats"]')
  await page.waitForSelector('[data-testid=days-total]')
  check('stats count a played day', (await page.textContent('[data-testid=days-total]')) === '1')
  await shot('stats-light')

  // 6. Dark theme
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const [name, hash] of [
    ['today', '#/'],
    ['games', '#/games'],
    ['stats', '#/stats'],
  ]) {
    await page.goto(`${BASE}${hash}`)
    await page.waitForSelector('.screen')
    await shot(`${name}-dark`)
  }
  async function freeGame(id, name, ready) {
    await page.goto(`${BASE}#/play/free/${id}?level=2&seed=1234`)
    await page.waitForSelector('[data-testid=start]')
    await closeHowToIfOpen()
    await page.click('[data-testid=start]')
    await ready()
    await shot(name)
  }
  await freeGame('sudoku', 'game-sudoku-dark', async () => {
    await page.waitForSelector('.sd-cell')
    const e = await page.$$eval('.sd-cell:not(.is-given)', (els) => els.map((x) => x.dataset.cell))
    await page.click(`[data-cell="${e[4]}"]`)
    await page.click('.sd-pad [data-key="4"]')
    await page.click('[data-testid=notes]')
    await page.click(`[data-cell="${e[5]}"]`)
    await page.click('.sd-pad [data-key="2"]')
    await page.click('.sd-pad [data-key="6"]')
  })
  await freeGame('arithmetic', 'game-arithmetic-dark', async () => {
    await page.waitForSelector('[data-testid=ar-problem]')
    await page.click('.ar-pad [data-key="1"]')
  })
  await freeGame('nback', 'game-nback-dark', async () => {
    await page.waitForSelector('[data-lit]', { timeout: 8000 })
  })
  await page.goto(`${BASE}#/`)

  // 7. Small phone: 360x640
  await page.emulateMedia({ colorScheme: 'light' })
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto(`${BASE}#/`)
  await page.waitForSelector('.screen')
  await shot('small-today-light')
  for (const id of ['sudoku', 'arithmetic', 'nback']) {
    await freeGame(id, `small-game-${id}-light`, async () => {
      await page.waitForSelector(id === 'sudoku' ? '.sd-cell' : id === 'nback' ? '.nb-cell' : '[data-testid=ar-problem]')
    })
    const overflow = await page.evaluate(() => {
      const el = document.querySelector('.play')
      const doc = document.documentElement
      return { scroll: doc.scrollHeight > innerHeight + 1, body: el.scrollHeight > el.clientHeight + 1 }
    })
    check(`no overflow at 360x640 in ${id}`, !overflow.scroll && !overflow.body, JSON.stringify(overflow))
    const small = await page.$$eval('.play button', (els) =>
      els
        .filter((b) => !b.classList.contains('sd-cell') && !b.disabled && b.offsetParent)
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.height < 44 || r.width < 44).length,
    )
    check(`tap targets >= 44px in ${id}`, small === 0, `${small} small`)
  }
  // Laptop
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${BASE}#/`)
  await page.waitForSelector('.screen')
  await shot('laptop-today-light')
  await freeGame('sudoku', 'laptop-game-sudoku-light', () => page.waitForSelector('.sd-cell'))
  await page.setViewportSize({ width: 390, height: 844 })

  // 8. Offline: emulate no network AND stop the server, then reload
  await page.goto(`${BASE}#/`)
  await page.waitForSelector('.screen')
  await context.setOffline(true)
  await new Promise((r) => server.close(r))
  server.closeAllConnections?.()
  await page.reload()
  await page.waitForSelector('[data-testid=slot-0]', { timeout: 10000 })
  check('offline reload shows Today', true)
  await page.goto(`${BASE}#/play/free/arithmetic?level=1&seed=99`)
  await page.waitForSelector('[data-testid=start]')
  await page.click('[data-testid=start]')
  await page.waitForSelector('[data-testid=ar-problem]')
  check('offline: a game starts', true, await page.textContent('[data-testid=ar-problem]'))
  await page.goto(`${BASE}#/play/free/sudoku?level=3&seed=42`)
  await page.click('[data-testid=start]')
  await page.waitForSelector('.sd-cell', { timeout: 15000 })
  check('offline: sudoku worker generates', true)
  await shot('offline-sudoku-light')

  check('no requests outside the app origin', foreign.length === 0, foreign.join(' '))
  check('no page errors', errors.length === 0, errors.join(' | '))

  await browser.close()
  console.log(`\nsmoke passed: ${checks.length} checks`)
}

main().catch((e) => {
  console.error('\nSMOKE FAILED:', e.message)
  process.exit(1)
})
