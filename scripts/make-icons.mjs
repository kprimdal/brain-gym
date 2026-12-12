// Renders public/icon.svg to the PNG icons the manifest needs. Run once after editing the SVG:
//   node scripts/make-icons.mjs
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'

const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()
const out = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['apple-touch-icon.png', 180, true],
  ['icon-512-maskable.png', 512, true],
]
for (const [name, size, fullBleed] of out) {
  // Maskable and Apple icons: full-bleed background, artwork inside the safe zone.
  const inner = fullBleed
    ? `<div style="width:${size}px;height:${size}px;background:#2c5f66;display:flex;align-items:center;justify-content:center"><img src="data:image/svg+xml;base64,${Buffer.from(svg.replace('rx="112"', 'rx="0"')).toString('base64')}" style="width:${Math.round(size * 0.82)}px;height:${Math.round(size * 0.82)}px"></div>`
    : `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="width:${size}px;height:${size}px;display:block">`
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0;background:transparent">${inner}</body></html>`)
  await page.screenshot({ path: new URL(`../public/${name}`, import.meta.url).pathname, omitBackground: !fullBleed })
  console.log('wrote', name)
}
await browser.close()
