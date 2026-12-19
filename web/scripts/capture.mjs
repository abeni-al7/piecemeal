// Pictures of the page for looking at: node scripts/capture.mjs [url]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const url = process.argv[2] ?? 'http://localhost:5342'
const dir = '.impeccable/review/'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch()
for (const [name, width, height] of [['wide', 1440, 1000], ['phone', 390, 844]]) {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('console', (m) => m.type() === 'error' && console.log(m.text()))
  p.on('pageerror', (e) => console.log(String(e)))
  await p.goto(url)
  await p.getByRole('heading', { level: 1, name: /back together/ }).filter({ hasText: /^\d/ }).waitFor()
  await p.screenshot({ path: `${dir}${name}-scan.png` })
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${dir}${name}.png`, fullPage: true })
  console.log(name, await p.locator('h1').innerText(), 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
}
await browser.close()
