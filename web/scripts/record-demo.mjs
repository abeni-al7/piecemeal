// Records the demo video: node scripts/record-demo.mjs [url] [out-dir]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5342'
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, recordVideo: { dir: out, size: { width: 1280, height: 1000 } } })
const p = await context.newPage()
const begun = Date.now()
const button = (name) => p.getByRole('button', { name, exact: true })
await p.goto(url)
await p.locator('.table .tab').first().waitFor({ timeout: 60_000 })
// The wait depends on the computer. The film is cut to the last two seconds of it.
console.log(`cut ${((Date.now() - begun) / 1000 - 2).toFixed(1)}`)
await pause(3500)
// Once more from the beginning: as scanned, and back together.
await button('As scanned').click()
await pause(2500)
await button('Back together').click()
await pause(2500)

/** Steps to a join, as someone would who reads along. */
const goTo = async (n) => {
  while (Number((await p.locator('#join').innerText()).split(' ')[1]) < n) {
    await button('Join to the right').click()
    await pause(700)
  }
}
// "short no|d on the" is wrong, and the second choice reads "short notice". After one more answer the letter is whole.
await goTo(14)
await pause(1800)
await p.locator('.others button').nth(1).hover()
await pause(900)
await button('Put choice 2 here').click()
await pause(2600)
await goTo(18)
await pause(1500)
await p.locator('.others button').first().hover()
await pause(900)
await button('Put choice 1 here').click()
await pause(2500)
await p.mouse.move(400, 700)
for (let i = 0; i < 5; i++) {
  await p.mouse.wheel(0, 90)
  await pause(140)
}
await pause(3500)
await context.close()
await browser.close()
