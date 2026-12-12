// Screenshots of every game's how-to sheet, light and dark, for checking the pictures.
//   node scripts/howto-shots.mjs <base-url> <out-dir> [gameId ...]
// With no game ids it reads them from src/games/. The base URL is a running
// `npx vite --port N` (or a preview of dist/), e.g. http://localhost:5311/
import { chromium } from 'playwright'
import { mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const [base, out, ...ids] = process.argv.slice(2)
if (!base || !out) {
  console.error('usage: node scripts/howto-shots.mjs <base-url> <out-dir> [gameId ...]')
  process.exit(2)
}
const games = ids.length ? ids : readdirSync(join(ROOT, 'src/games'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
let failed = 0
for (const scheme of ['light', 'dark']) {
  // Phone width; tall enough that the whole sheet shows without scrolling.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 1500 }, deviceScaleFactor: 2, colorScheme: scheme })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => {
    failed++
    console.error(`pageerror: ${e.message}`)
  })
  for (const id of games) {
    await page.goto(`${base.replace(/\/$/, '')}/#/play/free/${id}`)
    await page.reload()
    try {
      await page.waitForSelector('.sheet', { timeout: 8000 })
      await page.waitForTimeout(250)
      const figs = await page.locator('.howto-fig').count()
      await page.locator('.sheet').screenshot({ path: join(out, `${id}-${scheme}.png`) })
      console.log(`${id}-${scheme}.png  figures=${figs}`)
    } catch (e) {
      failed++
      console.error(`${id} (${scheme}): ${e.message.split('\n')[0]}`)
    }
  }
  await ctx.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
