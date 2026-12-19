// Finds the strips on a scan. They lie beside each other on a sheet of another colour without touching, a little askew, and
// any of them may be upside down.

import { brightness, median, sample, type Picture, type Strip } from './image.ts'

/** Strips shorter than this part of the longest one are scraps, dust or a ruler. */
const SCRAP = 0.5
/** A strip is at least this many times as long as it is wide. A whole page is not. */
const SLENDER = 2.2
/** Paper that is cut off here at each long edge, in pixels, as its colour is mixed with the sheet under it. */
const EDGE = 1

/** With a border as light as this in every colour, the scan is of a page, or of strips on white, which cannot be told apart. */
const WHITE = 225

/** The colour of the sheet under the strips, from the border of the scan. */
function ground(p: Picture): [number, number, number] {
  const sides: number[][] = [[], [], []]
  const take = (x: number, y: number) => {
    for (let c = 0; c < 3; c++) sides[c]!.push(p.data[4 * (y * p.width + x) + c]!)
  }
  const step = Math.max(1, Math.floor((p.width + p.height) / 800))
  for (let x = 0; x < p.width; x += step) {
    take(x, 1)
    take(x, p.height - 2)
  }
  for (let y = 0; y < p.height; y += step) {
    take(1, y)
    take(p.width - 2, y)
  }
  return [median(sides[0]!), median(sides[1]!), median(sides[2]!)]
}

/** The best cut between two heaps of numbers from 0 to 255, after Otsu. */
function divide(counts: Float64Array): number {
  const total = counts.reduce((a, b) => a + b, 0)
  const sum = counts.reduce((a, n, i) => a + n * i, 0)
  let low = 0
  let lowSum = 0
  let best = -1
  let at = 0
  for (let i = 0; i < 255; i++) {
    low += counts[i]!
    lowSum += counts[i]! * i
    if (!low || low === total) continue
    const gap = lowSum / low - (sum - lowSum) / (total - low)
    const between = low * (total - low) * gap * gap
    if (between > best) {
      best = between
      at = i
    }
  }
  return at + 0.5
}

/** How far each pixel is from the colour of the sheet. */
function distance(p: Picture, [r, g, b]: [number, number, number]): Uint8Array {
  const out = new Uint8Array(p.width * p.height)
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    const [x, y, z] = [p.data[j]! - r, p.data[j + 1]! - g, p.data[j + 2]! - b]
    out[i] = Math.min(255, Math.sqrt(x * x + y * y + z * z) / 1.2)
  }
  return out
}

/** A ruled line as dark as the sheet would cut a strip in two, so gaps of a few pixels down the scan are filled. */
function bridged(mask: Uint8Array, width: number): Uint8Array {
  const LINE = 5
  const out = mask.slice()
  for (let x = 0; x < width; x++) {
    let last = -1
    for (let i = x, y = 0; i < mask.length; i += width, y++) {
      if (!mask[i]) continue
      if (last >= 0 && y - last > 1 && y - last <= LINE + 1) for (let k = last + 1; k < y; k++) out[k * width + x] = 1
      last = y
    }
  }
  return out
}

interface Patch {
  area: number
  /** Pixels on its rim, as x and y in turn. */
  rim: number[]
  cx: number
  cy: number
  angle: number
}

function patches(mask: Uint8Array, width: number, height: number): Patch[] {
  const seen = new Uint8Array(mask.length)
  const queue = new Int32Array(mask.length)
  const out: Patch[] = []
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue
    let head = 0
    let tail = 0
    queue[tail++] = start
    seen[start] = 1
    let [sx, sy, sxx, syy, sxy] = [0, 0, 0, 0, 0]
    const rim: number[] = []
    while (head < tail) {
      const i = queue[head++]!
      const x = i % width
      const y = (i - x) / width
      sx += x
      sy += y
      sxx += x * x
      syy += y * y
      sxy += x * y
      let inside = 0
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1]) {
        if (j < 0 || !mask[j]) continue
        inside++
        if (!seen[j]) {
          seen[j] = 1
          queue[tail++] = j
        }
      }
      if (inside < 4) rim.push(x, y)
    }
    if (tail < 200) continue
    const cx = sx / tail
    const cy = sy / tail
    // The direction in which it is longest, as an angle from the vertical.
    const angle = 0.5 * Math.atan2(2 * (sxy / tail - cx * cy), syy / tail - cy * cy - (sxx / tail - cx * cx))
    out.push({ area: tail, rim, cx, cy, angle })
  }
  return out
}

/** A straight line v = at + slope × u through most of the points, whatever the rest do. */
function line(points: [number, number][]): { at: number; slope: number } {
  let use = points
  let fit = { at: median(points.map((p) => p[1])), slope: 0 }
  for (let round = 0; round < 6; round++) {
    const n = use.length
    const mu = use.reduce((a, p) => a + p[0], 0) / n
    const mv = use.reduce((a, p) => a + p[1], 0) / n
    const suu = use.reduce((a, p) => a + (p[0] - mu) ** 2, 0)
    const slope = suu ? use.reduce((a, p) => a + (p[0] - mu) * (p[1] - mv), 0) / suu : 0
    fit = { at: mv - slope * mu, slope }
    const off = points.map((p) => Math.abs(p[1] - fit.at - fit.slope * p[0]))
    const limit = Math.max(0.8, 2.5 * median(off))
    use = points.filter((_, i) => off[i]! <= limit)
  }
  return fit
}

/** Cuts one strip out of the scan and sets it upright. */
function lift(p: Picture, patch: Patch, scan: number): Strip | null {
  const { cx, cy, rim } = patch
  let angle = patch.angle
  let sides = { left: 0, right: 0, top: 0, bottom: 0 }
  for (let round = 0; round < 3; round++) {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    // u runs down the strip and v across it.
    const uv: [number, number][] = []
    for (let i = 0; i < rim.length; i += 2) {
      const [dx, dy] = [rim[i]! - cx, rim[i + 1]! - cy]
      uv.push([dx * sin + dy * cos, dx * cos - dy * sin])
    }
    const us = Float64Array.from(uv, (q) => q[0]).sort()
    const [top, bottom] = [us[0]!, us[us.length - 1]!]
    // The outermost points in each slice, without the two ends.
    const most = new Map<number, [number, number]>()
    const least = new Map<number, [number, number]>()
    for (const q of uv) {
      const k = Math.round(q[0])
      if (k < top + 8 || k > bottom - 8) continue
      if (!most.has(k) || most.get(k)![1] < q[1]) most.set(k, q)
      if (!least.has(k) || least.get(k)![1] > q[1]) least.set(k, q)
    }
    if (most.size < 20) return null
    const right = line([...most.values()])
    const left = line([...least.values()])
    const middle = (right.at + left.at) / 2
    // The same for the two ends. Print leaves holes in the patch, so only the outermost points count here too.
    const ends = new Map<number, [number, number]>()
    for (const [u, v] of uv) {
      const k = Math.round(v)
      if (Math.abs(v - middle) > (right.at - left.at) / 3) continue
      const e = ends.get(k)
      ends.set(k, e ? [Math.min(e[0], u), Math.max(e[1], u)] : [u, u])
    }
    const both = [...ends.values()]
    sides = { left: left.at, right: right.at, top: median(both.map((e) => e[0])), bottom: median(both.map((e) => e[1])) }
    if (round < 2) angle += Math.atan((right.slope + left.slope) / 2)
  }
  const width = Math.round(sides.right - sides.left + 1 - 2 * EDGE)
  const height = Math.round(sides.bottom - sides.top + 1)
  if (width < 6 || height < 40 || height < SLENDER * width) return null
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const data = new Uint8ClampedArray(4 * width * height)
  const pixel = new Float64Array(3)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = sides.top + y
      const v = sides.left + EDGE + x
      sample(p, cx + u * sin + v * cos, cy + u * cos - v * sin, pixel)
      const i = 4 * (y * width + x)
      data[i] = pixel[0]!
      data[i + 1] = pixel[1]!
      data[i + 2] = pixel[2]!
      data[i + 3] = 255
    }
  const strip = { width, height, data }
  return { ...strip, grey: brightness(strip), at: { scan, x: cx, y: cy, angle } }
}

/** All strips on one scan, from left to right. Empty when there are none, as on a picture of a whole page. */
export function findStrips(p: Picture, scan = 0): Strip[] {
  const card = ground(p)
  if (Math.min(...card) > WHITE) return []
  const far = distance(p, card)
  const counts = new Float64Array(256)
  for (const d of far) counts[d]!++
  const limit = Math.max(24, divide(counts))
  const mask = bridged(far.map((d) => (d > limit ? 1 : 0)), p.width)
  const all = patches(mask, p.width, p.height)
    .map((x) => lift(p, x, scan))
    .filter((s) => s !== null)
  const longest = Math.max(0, ...all.map((s) => s.height))
  return all.filter((s) => s.height >= SCRAP * longest).sort((a, b) => a.at.x - b.at.x)
}
