import { expect, test } from 'vitest'
import { arrange, draw, findStrips, mend, NOTHING, order, shred, turnPage, type Picture } from '../src/index.ts'

/** A page of slanted strokes and curls in lines, drawn without a font. */
function page(width = 1500, height = 2100): Picture {
  const data = new Uint8ClampedArray(4 * width * height).fill(255)
  const dot = (x: number, y: number) => {
    for (let dy = 0; dy < 5; dy++)
      for (let dx = 0; dx < 5; dx++) {
        const i = 4 * ((Math.round(y) + dy) * width + Math.round(x) + dx)
        data[i] = data[i + 1] = data[i + 2] = 20
      }
  }
  let seed = 5
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let line = 130; line < height - 150; line += 52) {
    // Lines end at different places, which tells up from down.
    for (let x = 110; x < width - 140 - rnd() * 200; x += 24 + rnd() * 12) {
      const [lean, curl, tall] = [rnd() * 20 - 10, rnd() * 16 - 8, 20 + rnd() * 18]
      for (let t = 0; t <= 1; t += 0.02) dot(x + lean * t + curl * Math.sin(3 * t), line + 38 - tall * t)
      for (let t = 0; t <= 1; t += 0.03) dot(x + 22 * t, line + 20 + 12 * Math.sin(6 * t + curl))
    }
  }
  return { width, height, data }
}

const shredded = shred(page(), { strips: 18, lost: 1, seed: 3 })
const found = findStrips(shredded.scan)
const { mended, blank } = mend(found)
const origin = mended.strips.map((s) => shredded.truth[found.findIndex((f) => f.at.x === s.at.x)]!.strip)

test('every strip is found and set upright', () => {
  expect(found).toHaveLength(18)
  for (const s of found) {
    expect(Math.abs(s.width - 81)).toBeLessThanOrEqual(1)
    expect(Math.abs(s.height - 2100)).toBeLessThanOrEqual(3)
  }
})

test('margins are left out, and the rest is in order', () => {
  expect(blank.length).toBeGreaterThan(0)
  const steps = mended.row.slice(1).map((i, k) => origin[i]! - origin[mended.row[k]!]!)
  const way = steps.filter((s) => s === 1).length > steps.length / 2 ? 1 : -1
  expect(steps.filter((s) => s === way).length).toBeGreaterThanOrEqual(steps.length - 1)
})

test('a join that is said to be wrong is never made again, and one said to be right stays', () => {
  const n = mended.strips.length
  const k = mended.row[3]! * n + mended.row[4]!
  const parted = arrange(mended.strips, mended.matches, { right: new Set(), wrong: new Set([k]) })
  expect(parted.joins.some((j) => j.from * n + j.to === k)).toBe(false)
  expect([...parted.row].sort()).toEqual([...mended.row].sort())
  const odd = mended.row[1]! * n + mended.row[6]!
  const kept = arrange(mended.strips, mended.matches, { right: new Set([odd]), wrong: new Set() })
  expect(kept.joins.find((j) => j.from * n + j.to === odd)?.trust).toBe('said')
})

test('a page that is turned round has the same joins, and twice round is the same page', () => {
  const once = turnPage(mended, NOTHING)
  expect(once.mended.row).toEqual([...mended.row].reverse())
  const twice = turnPage(once.mended, once.said)
  expect(twice.mended.row).toEqual(mended.row)
  expect(draw(twice.mended).data).toEqual(draw(mended).data)
})

test('a scan of a whole page, an empty one and one strip are no page to mend', () => {
  expect(findStrips(page())).toHaveLength(0)
  const { scan } = shred(page(), { strips: 18 })
  const card = { ...scan, data: scan.data.map((_, i) => [44, 110, 140, 255][i % 4]!) }
  expect(findStrips(card)).toHaveLength(0)
  expect(mend([]).mended.row).toEqual([])
  expect(mend(found.slice(5, 6)).mended.joins).toEqual([])
})

test('the order with the best joins is found', () => {
  // Distances of points on a line: the best order is the line itself.
  const n = 9
  const at = [4, 0, 7, 2, 8, 1, 5, 3, 6]
  const score = Float64Array.from({ length: n * n }, (_, k) => (Math.floor(k / n) === k % n ? -Infinity : -Math.abs(at[k % n]! - at[Math.floor(k / n)]! - 1)))
  expect(order(score, n).row.map((i) => at[i])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
})
