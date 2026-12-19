// Makes public/example.jpg: an invented letter, shredded by the core and laid on blue card.
//   node web/scripts/example.mjs
// Needs Chromium, pdftoppm and ffmpeg.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { shred } from '../../core/src/index.ts'

const dir = mkdtempSync(join(tmpdir(), 'piecemeal-'))
const rows = [
  ['Flour, 50 kg', 4, '2,850.00', '11,400.00'],
  ['Sugar, 50 kg', 2, '4,100.00', '8,200.00'],
  ['Dry yeast, 500 g', 12, '310.00', '3,720.00'],
  ['Sunflower oil, 20 l', 3, '3,950.00', '11,850.00'],
  ['Paper bags, 1,000', 5, '640.00', '3,200.00'],
]
const html = `<style>
body{font:11.5pt/1.5 'Liberation Serif';margin:0}h1{font:bold 21pt 'Liberation Serif';margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}
td,th{border:1px solid #222;padding:5px 9px;text-align:left}td:nth-child(n+2),th:nth-child(n+2){text-align:right}.r{text-align:right}</style>
<h1>Morning Street Bakery</h1><p>14 Market Lane, behind the old post office</p><p class="r">3 February 2026</p>
<p>Dear Mr Halden,</p>
<p>Thank you for taking over the deliveries at such short notice. As we agreed on the telephone, the first load comes on Thursday before six in the morning. The side door will be open and somebody will be there to count the sacks with your driver. Please do not leave anything in the yard, as it has rained in there since the gutter came down.</p>
<p>This is what we need for the first two weeks:</p>
<table><tr><th>Goods<th>Number<th>Price each<th>Together${rows.map((r) => '<tr>' + r.map((c) => `<td>${c}`).join('')).join('')}<tr><th colspan="3">To pay<th>38,370.00</table>
<p>We pay half when the goods arrive and the rest at the end of the month. If the price of sugar goes up again before then, call me first, because I would rather order one sack less than change the price of the buns a third time this winter.</p>
<p>One more thing. The last supplier sent the invoices to my brother, who keeps them in a drawer and forgets them. Send yours to me, at the address above, and write the order number 2026-017 on the outside.</p>
<p>With kind regards,</p><br><p>Ada Winterbourne<br>Morning Street Bakery</p>`
const browser = await chromium.launch()
const page = await browser.newPage()
await page.setContent(html)
await page.pdf({ path: join(dir, 'a.pdf'), format: 'A4', margin: { top: '20mm', bottom: '18mm', left: '20mm', right: '20mm' } })
await browser.close()
execFileSync('pdftoppm', ['-r', '250', '-l', '1', '-singlefile', join(dir, 'a.pdf'), join(dir, 'a')])
const b = readFileSync(join(dir, 'a.ppm'))
const head = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 60).toString('latin1'))
const [width, height] = [Number(head[1]), Number(head[2])]
const data = new Uint8ClampedArray(4 * width * height).fill(255)
for (let i = 0, j = head[0].length; i < data.length; i += 4, j += 3) data.set(b.subarray(j, j + 3), i)
const { scan } = shred({ width, height, data }, { strips: 30, lost: 1, seed: 11, grain: 0.01, ground: [44, 110, 140] })
writeFileSync(join(dir, 'a.raw'), scan.data)
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${scan.width}x${scan.height}`, '-i', join(dir, 'a.raw'), '-q:v', '5', '-pix_fmt', 'yuvj420p', join(import.meta.dirname, '../public/example.jpg')])
if (process.argv[2]) writeFileSync(process.argv[2], b)
rmSync(dir, { recursive: true })
