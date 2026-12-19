// Prints test pages from the texts of this repository in several layouts, as .ppm files:
//   node core/conformance/pages.mjs <out-dir>
// Needs Chromium through Playwright and pdftoppm.

import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const out = process.argv[2]
const projects = join(import.meta.dirname, '../../..')
const words = (name, from, n) =>
  readFileSync(join(projects, name, 'README.md'), 'utf8')
    .replace(/```[\s\S]*?```|!?\[[^\]]*\]\([^)]*\)|[|`*#>-]/g, ' ')
    .split(/\s+/)
    .slice(from, from + n)
    .join(' ')
const paragraphs = (name, n, each) => Array.from({ length: n }, (_, i) => `<p>${words(name, i * each, each)}</p>`).join('')
const rows = Array.from({ length: 34 }, (_, i) => `<tr><td>${2041 + i * 7}<td>${words('demoz', 20 + i * 3, 3)}<td>${((i * 7919) % 9000) / 100 + 12}<td>${(i * 31) % 17}<td>${((i * 104729) % 90000) / 100}`).join('')
const PAGES = {
  letter: ['Liberation Serif', 12, `<p>14 March 2026</p><p>To whom it may concern,</p>${paragraphs('foolscap', 5, 75)}<p>Yours faithfully,</p><br><p>M. Tessema</p>`],
  report: ['Liberation Sans', 10.5, `<h1>${words('thrum', 4, 6)}</h1>${paragraphs('thrum', 8, 70)}`],
  columns: ['DejaVu Serif', 8.5, `<h1>${words('whence', 6, 5)}</h1><div style="columns:2">${paragraphs('whence', 10, 70)}</div>`],
  typed: ['Liberation Mono', 11, paragraphs('offcut', 6, 62)],
  table: ['Liberation Sans', 10, `<h2>Stock on 1 March</h2><table>${rows}</table>`],
  sparse: ['Liberation Serif', 12, `<h2>Minutes</h2>${paragraphs('stint', 3, 45)}`],
}

const browser = await chromium.launch()
for (const [name, [font, size, body]] of Object.entries(PAGES)) {
  const page = await browser.newPage()
  await page.setContent(`<style>body{font:${size}pt/1.45 '${font}';margin:0}td{padding:3px 22px 3px 0;border-bottom:1px solid #999}</style>${body}`)
  const pdf = join(out, name + '.pdf')
  await page.pdf({ path: pdf, format: 'A4', margin: { top: '20mm', bottom: '20mm', left: '20mm', right: '20mm' } })
  execFileSync('pdftoppm', ['-r', '300', '-l', '1', '-singlefile', pdf, join(out, name)])
  rmSync(pdf)
}
await browser.close()
