// Records the demo video: node scripts/record-demo.mjs [url] [out-dir]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5342'
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, recordVideo: { dir: out, size: { width: 1280, height: 1000 } } })
const p = await context.newPage()
const button = (name) => p.getByRole('button', { name, exact: true })
await p.goto(url)
await p.locator('.table .tab').first().waitFor({ timeout: 60_000 })
await pause(2500)
if ((await p.locator('.strip').first().evaluate((e) => new DOMMatrix(e.style.transform).a)) < 0) await button('Turn the page round').click()
await pause(1500)
await p.mouse.move(400, 700)
for (let i = 0; i < 4; i++) {
  await p.mouse.wheel(0, 90)
  await pause(150)
}
await pause(1500)
// Once more from the beginning: as scanned, and back together.
await button('As scanned').click()
await pause(2200)
await button('Back together').click()
await pause(2200)
for (let i = 0; i < 4; i++) {
  await button('Join to the right').click()
  await pause(900)
}
await button('They do not').click()
await pause(2400)
await button('Undo').click()
await pause(2000)
await button('They belong together').click()
await pause(2200)
await context.close()
await browser.close()
