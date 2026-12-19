// Says how well the right edge of one strip goes with the left edge of another.
//
// Nothing about print is built in. The strips themselves show how it behaves: two columns of pixels that lie a little apart
// inside a strip are neighbours for certain, and columns of different strips are not. What is seen on both sides of the first
// kind of gap is counted, and what would be seen by chance. The logarithm of the two, added up along an edge, says how much
// more likely it is that two strips belong together than that they do not.

import { turned, type Strip } from './image.ts'

/**
 * What is looked at beside an edge, from each row: how far in and how far down, in pixels of a page of 3,508 rows, which is A4
 * at 300 dots an inch. Five places on the edge, three a little further in and one more behind them. This pattern
 * found the most neighbours of those I tried.
 */
const PLACES: [number, number][] = [[0, -4], [0, -2], [0, 0], [0, 2], [0, 4], [4, -4], [4, 0], [4, 4], [9, 0]]
const FULL = 3508
const CODES = 1 << PLACES.length
/** The bit of the place on the edge itself. */
const HERE = 4
/** How far two strips may have slid against each other, in pixels. */
const SLIDE = 5

/** Asked for many times for each strip. */
const inks = new WeakMap<Strip, Uint8Array>()

/** Print, as 1 for each pixel that is clearly darker than the paper. */
export function inked(s: Strip): Uint8Array {
  const known = inks.get(s)
  if (known) return known
  const counts = new Float64Array(256)
  for (let i = 0; i < s.grey.length; i += 3) counts[Math.round(s.grey[i]! * 255)]!++
  let half = s.grey.length / 6
  let paper = 255
  while (paper > 0 && (half -= counts[paper]!) > 0) paper--
  const limit = paper / 255 - 0.22
  const ink = new Uint8Array(s.grey.length)
  for (let i = 0; i < ink.length; i++) if (s.grey[i]! < limit) ink[i] = 1
  inks.set(s, ink)
  return ink
}

/** What an edge looks like at each row, one bit for each place. `inwards` is 1 for a left edge and -1 for a right one. */
function codes(ink: Uint8Array, width: number, height: number, column: number, inwards: 1 | -1): Uint16Array {
  const out = new Uint16Array(height)
  const scale = height / FULL
  PLACES.forEach(([far, low], k) => {
    const x = column + inwards * Math.round(far * scale)
    const d = Math.round(low * scale)
    if (x < 0 || x >= width) return
    for (let y = Math.max(0, -d); y < Math.min(height, height - d); y++) out[y]! |= ink[(y + d) * width + x]! << k
  })
  return out
}

export interface Matches {
  /** How well strip j follows strip i, at `i * n + j`. Above 0 speaks for it, below against. In natural logarithms. */
  score: Float64Array
  /** How far j has to be moved down for that. */
  slide: Int8Array
  n: number
  /** The paper that is missing between two strips, in pixels, as it fits best. */
  gap: number
}

/** Neighbouring rows say nearly the same, so each of them counts as this many times less. */
const SAME = 2
/** A pair of codes has to be seen more often than this before it is believed. */
const DOUBT = 3

function table(strips: Strip[], inks: Uint8Array[], gap: number, columns: number): Float32Array {
  const joint = new Float32Array(CODES * CODES)
  const one = new Float64Array(CODES)
  const two = new Float64Array(CODES)
  strips.forEach((s, k) => {
    const deep = Math.round((9 * s.height) / FULL)
    const step = Math.max(1, Math.floor((s.width - gap - 2 * deep) / columns))
    for (let x = deep; x + gap + 1 + deep < s.width; x += step) {
      const a = codes(inks[k]!, s.width, s.height, x, -1)
      const b = codes(inks[k]!, s.width, s.height, x + gap + 1, 1)
      for (let y = 0; y < s.height; y++) {
        joint[a[y]! * CODES + b[y]!]!++
        one[a[y]!]!++
        two[b[y]!]!++
      }
    }
  })
  const total = one.reduce((x, y) => x + y, 0) || 1
  for (let a = 0; a < CODES; a++)
    for (let b = 0; b < CODES; b++) {
      const k = a * CODES + b
      const chance = (one[a]! * two[b]!) / total
      joint[k] = Math.max(-4, Math.min(4, Math.log((joint[k]! + DOUBT) / (chance + DOUBT)))) / SAME
    }
  return joint
}

/** A rule beside a cut gives hundreds of equal rows, which are one thing seen and not hundreds. The second equal row counts half, the third a third. */
const AGAIN = Float64Array.from({ length: 256 }, (_, run) => (run ? 1 / run : 0))

function compare(rights: Uint16Array[], lefts: Uint16Array[], worth: Float32Array, slides: number, each: number): { score: Float64Array; slide: Int8Array } {
  const n = rights.length
  const score = new Float64Array(n * n).fill(-Infinity)
  const slide = new Int8Array(n * n)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const a = rights[i]!
      const b = lefts[j]!
      for (let d = -slides; d <= slides; d++) {
        let sum = -Math.abs(d) * 0.3
        const to = Math.min(a.length, b.length + d)
        let last = -1
        let run = 1
        for (let y = Math.max(0, d); y < to; y += each) {
          const k = a[y]! * CODES + b[y - d]!
          run = k === last ? run + 1 : 1
          last = k
          sum += worth[k]! * AGAIN[Math.min(run, 255)]!
        }
        if (sum > score[i * n + j]!) {
          score[i * n + j] = sum
          slide[i * n + j] = d
        }
      }
    }
  return { score, slide }
}

const edges = (strips: Strip[], inks: Uint8Array[], side: 'left' | 'right') => strips.map((s, i) => codes(inks[i]!, s.width, s.height, side === 'left' ? 0 : s.width - 1, side === 'left' ? 1 : -1))

/**
 * All strips must be the right way up. They are compared from their top ends.
 * With `each` above 1, only every so many rows are read, for a rougher answer. Scores are then smaller by as much.
 */
export function match(strips: Strip[], known?: number, each = 1): Matches {
  const n = strips.length
  const inks = strips.map(inked)
  const rights = edges(strips, inks, 'right')
  const lefts = edges(strips, inks, 'left')
  // The right gap is the one at which strips find the best partners. A part of the rows is enough to see it.
  let gap = known ?? 1
  let most = -Infinity
  for (let g = 1; known === undefined && g <= 7; g++) {
    const { score } = compare(rights, lefts, table(strips, inks, g, 5), 1, 4)
    let fit = 0
    for (let i = 0; i < n; i++) fit += Math.max(0, ...score.subarray(i * n, i * n + n))
    if (fit <= most) continue
    most = fit
    gap = g
  }
  const found = compare(rights, lefts, table(strips, inks, gap, each > 1 ? 8 : 24), SLIDE, each)
  // Two margins look alike, which says nothing: without this, the end of every line would be joined to the beginning.
  const isEmpty = (edge: Uint16Array) => edge.reduce((sum, code) => sum + (code & HERE ? 1 : 0), 0) < 0.004 * edge.length
  const ends = rights.map(isEmpty)
  const starts = lefts.map(isEmpty)
  for (let k = 0; k < n * n; k++) if (ends[Math.floor(k / n)] || starts[k % n]) found.score[k] = Math.min(0, found.score[k]!)
  return { ...found, n, gap }
}

/**
 * Which strips fit clearly better upside down than as they are. The lines of a table look alike from both ends, so the heights
 * of the lines alone do not settle it there.
 */
export function betterTurned(strips: Strip[], { gap }: Matches): boolean[] {
  const n = strips.length
  const both = [...strips, ...strips.map(turned)]
  const { score } = match(both, gap, 4)
  const way = new Array<number>(n).fill(0)
  const best = (k: number, w: number) => {
    let before = 0
    let after = 0
    for (let i = 0; i < n; i++) {
      if (i === k) continue
      const other = i + n * way[i]!
      before = Math.max(before, score[other * 2 * n + k + n * w]!)
      after = Math.max(after, score[(k + n * w) * 2 * n + other]!)
    }
    return before + after
  }
  const CLEARLY = 4
  for (let turns = 0; turns < n; turns++) {
    let at = -1
    let gain = CLEARLY
    for (let k = 0; k < n; k++) {
      const g = best(k, 1 - way[k]!) - best(k, way[k]!)
      if (g > gain) {
        gain = g
        at = k
      }
    }
    if (at < 0) break
    way[at] = 1 - way[at]!
  }
  return way.map((w) => w === 1)
}

/**
 * Which strips are upside down against the first. Lines of print lie at the same heights in every strip of a page, so the
 * ink along one strip is like that along another, or like it read backwards.
 */
export function upsideDown(strips: Strip[]): boolean[] {
  const bins = 400
  const profile = strips.map((s) => {
    const ink = inked(s)
    const out = new Float64Array(bins)
    for (let y = 0; y < s.height; y++) {
      let sum = 0
      for (let x = 0; x < s.width; x++) sum += ink[y * s.width + x]!
      out[Math.min(bins - 1, Math.floor((y * bins) / s.height))]! += sum / s.width
    }
    const mean = out.reduce((a, b) => a + b, 0) / bins
    const size = Math.sqrt(out.reduce((a, b) => a + (b - mean) ** 2, 0)) || 1
    return out.map((v) => (v - mean) / size)
  })
  const like = (a: Float64Array, b: Float64Array, back: boolean) => {
    let top = -1
    for (let d = -3; d <= 3; d++) {
      let sum = 0
      for (let i = Math.max(0, d); i < Math.min(bins, bins + d); i++) sum += a[i]! * b[back ? bins - 1 - (i - d) : i - d]!
      top = Math.max(top, sum)
    }
    return top
  }
  const n = strips.length
  const says = profile.map((a, i) => profile.map((b, j) => (i === j ? 0 : like(a, b, false) - like(a, b, true))))
  // The strongest opinions first, then everyone once more against all others.
  const way = new Array<number>(n).fill(0)
  if (n) way[0] = 1
  for (let k = 1; k < n; k++) {
    let at = -1
    let vote = 0
    for (let i = 0; i < n; i++) {
      if (way[i]) continue
      const v = says[i]!.reduce((sum, s, j) => sum + s * way[j]!, 0)
      if (at < 0 || Math.abs(v) > Math.abs(vote)) {
        at = i
        vote = v
      }
    }
    way[at] = vote < 0 ? -1 : 1
  }
  for (let round = 0; round < 10; round++)
    for (let i = 0; i < n; i++) {
      const v = says[i]!.reduce((sum, s, j) => sum + s * way[j]!, 0)
      if (v) way[i] = v < 0 ? -1 : 1
    }
  return way.map((w) => w < 0)
}
