// Shreds the test pages and counts how many joins are found:
//   node core/conformance/measure.ts <dir with .ppm files> [strips,strips] [seeds]

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findStrips, mend, shred, type Picture } from '../src/index.ts'

function ppm(file: string): Picture {
  const b = readFileSync(file)
  const head = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 60).toString('latin1'))!
  const [width, height] = [Number(head[1]), Number(head[2])]
  const data = new Uint8ClampedArray(4 * width * height).fill(255)
  for (let i = 0, j = head[0].length; i < data.length; i += 4, j += 3) data.set(b.subarray(j, j + 3), i)
  return { width, height, data }
}

const dir = process.argv[2]!
const counts = (process.argv[3] ?? '24,36').split(',').map(Number)
const seeds = Number(process.argv[4] ?? 1)
const LOST = [1, 3]
const trusts: Record<string, [number, number]> = {}
for (const file of readdirSync(dir).filter((f) => f.endsWith('.ppm')))
  for (const strips of counts)
    for (const lost of LOST)
      for (let seed = 1; seed <= seeds; seed++) {
        const { scan, truth } = shred(ppm(join(dir, file)), { strips, lost, seed: seed + Number(process.env.FROM ?? 0) })
        const start = performance.now()
        const found = findStrips(scan)
        const { mended: m, blank } = mend(found)
        const ms = performance.now() - start
        if (found.length !== strips) {
          console.log(file, strips, lost, `found ${found.length} strips`)
          continue
        }
        const of = m.strips.map((s) => truth[found.findIndex((f) => f.at.x === s.at.x)]!)
        // The page may have come out upside down as a whole.
        const ways = m.strips.map((s, i) => of[i]!.turned !== ((Math.round(s.at.angle / Math.PI) & 1) === 1))
        const upside = ways.filter(Boolean).length > of.length / 2
        let good = 0
        for (const j of m.joins) {
          const right = of[j.to]!.strip - of[j.from]!.strip === (upside ? -1 : 1) && ways[j.from] === upside && ways[j.to] === upside
          if (right) good++
          ;(trusts[j.trust] ??= [0, 0])[right ? 0 : 1]++
          if (process.env.MARGINS) console.log('  ', j.trust, right, j.margin.toFixed(1), j.score.toFixed(1))
        }
        console.log(file.padEnd(12), strips, `lost ${lost}`, `gap ${m.matches.gap}`, `joins ${good}/${m.joins.length}`, `blank ${blank.length}`, `wrong way ${ways.filter((w) => w !== upside).length}`, `${ms.toFixed(0)} ms`)
      }
console.log(Object.entries(trusts).map(([t, [a, b]]) => `${t}: ${a} right, ${b} wrong`).join('\n'))
