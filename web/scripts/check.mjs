// Uses the page like a visitor: node scripts/check.mjs [url]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5342'
const browser = await chromium.launch()
const errors = []
const elsewhere = []
let failed = 0
const ok = (what, good) => {
  if (!good) failed++
  console.log(good ? 'ok   ' : 'WRONG', what)
}
const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
p.on('pageerror', (e) => errors.push(String(e)))
p.on('request', (r) => !r.url().startsWith(url) && !/^(blob|data):/.test(r.url()) && elsewhere.push(r.url()))
p.setDefaultTimeout(60_000)
const button = (name) => p.getByRole('button', { name, exact: true })
const idle = () => p.waitForFunction(() => /^\d+ strips back together/.test(document.querySelector('h1').textContent) && document.querySelectorAll('.table .tab').length > 5)
/** Undo is off while the worker works as well, but turning the page is on only when it has finished. */
const undone = () => p.waitForFunction(() => document.querySelector('.tools > button:last-child').disabled && !document.querySelector('.tools > button').disabled)
const row = () => p.locator('.strip').evaluateAll((all) => all.map((e, i) => [new DOMMatrix(e.style.transform).e + e.offsetWidth / 2, i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' '))

await p.goto(url)
await idle()
ok('the example goes together', /^2\d strips back together/.test(await p.locator('h1').innerText()))
ok('blank strips are named', /nothing printed/.test(await p.locator('.note').innerText()))
const first = await row()

await button('Join to the right').click()
const which = await p.locator('#join').innerText()
await button('They do not').click()
await p.waitForFunction(() => !document.querySelector('.tools > button:last-child').disabled)
ok('saying no to a join moves strips', (await row()) !== first)
await button('Undo').click()
await undone()
ok('undo brings them back', (await row()) === first)
await button('Put choice 1 here').click()
await p.getByText('You said so').first().waitFor()
await p.waitForTimeout(1000)
ok('another strip can be chosen to follow', (await row()) !== first)
await p.locator('.tools > button:last-child').click()
await undone()
await button('They belong together').click()
await p.getByText('You said so').first().waitFor()
await p.waitForFunction(() => document.querySelector('.table [data-trust=said]'))
ok('saying yes keeps the join', (await p.locator('#join').innerText()) === which)
await button('Turn the page round').click()
await p.waitForTimeout(1200)
ok('turned round, the row is reversed', (await row()) === first.split(' ').reverse().join(' '))
await button('As scanned').click()
ok('the scan can be seen again', (await p.locator('.table .tab').count()) === 0)
await button('Back together').click()

const waiting = p.waitForEvent('download')
await button('Save the page').click()
const file = await waiting
ok('the page is saved as a picture', file.suggestedFilename() === 'page.png')

// The two answers that make the example whole.
await p.reload()
await idle()
for (const [join, choice] of [[14, 2], [18, 1]]) {
  while (Number((await p.locator('#join').innerText()).split(' ')[1]) < join) await button('Join to the right').click()
  await button(`Put choice ${choice} here`).click()
  await p.waitForFunction((n) => document.querySelectorAll('.table [data-trust=said]').length === n, join === 14 ? 1 : 2)
}
ok('two answers repair the example, and no guess is left', (await p.locator('.table [data-trust=guess]').count()) === 0)

const input = p.locator('input[type=file]')
await input.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('no picture') })
await p.getByRole('alert').waitFor()
ok('a file that is no picture is refused in words', /could not be read/.test(await p.getByRole('alert').innerText()))
await input.setInputFiles(await file.path())
await p.getByText('No strips were found').waitFor()
ok('a whole page is no strips', true)

await p.setViewportSize({ width: 320, height: 700 })
ok('no sideways scrolling at 320 pixels', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 320)
ok('nothing asked of other servers', elsewhere.length === 0)
ok('no errors ' + errors.join(' | '), errors.length === 0)
await browser.close()
if (failed) process.exit(1)
console.log('All checks passed.')
