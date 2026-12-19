// From strips to a page.

import { turned, type Picture, type Strip } from './image.ts'
import { betterTurned, inked, match, upsideDown, type Matches } from './match.ts'
import { NOTHING, order, type Join, type Said } from './order.ts'

/**
 * How far a join can be trusted. `sure` and `likely` come from how much the page would lose without it. A `blank` join has
 * nothing printed on one of its edges, so any other blank edge would do as well. At a `break` the two edges speak against each other:
 * another page begins, or a strip is missing.
 */
export type Trust = 'said' | 'sure' | 'likely' | 'guess' | 'blank' | 'break'

export interface Mended {
  strips: Strip[]
  matches: Matches
  row: number[]
  joins: (Join & { trust: Trust })[]
  /** How far each strip of the row is moved down. */
  down: number[]
}

export const LIMITS = { sure: 50, likely: 30 }

/** Print that touches an edge, as a share of its rows. */
function inkAt(s: Strip, side: 'left' | 'right'): number {
  const ink = inked(s)
  let n = 0
  for (let y = 0; y < s.height; y++) n += ink[y * s.width + (side === 'left' ? 0 : s.width - 1)]!
  return n / s.height
}

function trustOf(j: Join, strips: Strip[], said: Said): Trust {
  if (said.right.has(j.from * strips.length + j.to)) return 'said'
  const empty = Math.min(inkAt(strips[j.from]!, 'right'), inkAt(strips[j.to]!, 'left')) < 0.004
  if (j.score < -3) return 'break'
  if (empty) return 'blank'
  return j.margin >= LIMITS.sure ? 'sure' : j.margin >= LIMITS.likely ? 'likely' : 'guess'
}

/** Puts strips that are the right way up in order. Called again after a person has judged a join. */
export function arrange(strips: Strip[], matches: Matches, said: Said = NOTHING): Mended {
  const { row, joins } = order(matches.score, strips.length, said)
  const down = [0]
  row.slice(1).forEach((to, i) => down.push(down[i]! + matches.slide[row[i]! * strips.length + to]!))
  return { strips, matches, row, joins: joins.map((j) => ({ ...j, trust: trustOf(j, strips, said) })), down }
}

/** Strips from a margin have nothing to be placed by. */
const isBlank = (s: Strip) => {
  let n = 0
  for (const v of inked(s)) n += v
  return n < 0.002 * s.grey.length
}

/** The strips in order, and those with nothing on them, which are left out. */
export function mend(found: Strip[]): { mended: Mended; blank: Strip[] } {
  const printed = found.filter((s) => !isBlank(s))
  const turnAll = (all: Strip[], flip: boolean[]) => all.map((s, i) => (flip[i] ? turned(s) : s))
  const level = turnAll(printed, upsideDown(printed))
  const first = match(level)
  const strips = turnAll(level, betterTurned(level, first))
  return { mended: arrange(strips, match(strips, first.gap)), blank: found.filter(isBlank) }
}

/** The same page read from its other end. Nothing about the joins changes but their direction. */
export function turnPage(m: Mended, said: Said): { mended: Mended; said: Said } {
  const n = m.strips.length
  const strips = m.strips.map(turned)
  const back = <T extends Float64Array | Int8Array>(a: T, sign: 1 | -1): T => a.map((_, k) => sign * a[(k % n) * n + Math.floor(k / n)]!) as T
  // Slides turn round with the page, and strips of different lengths now begin at their other end.
  const slide = back(m.matches.slide, 1)
  for (let k = 0; k < n * n; k++) slide[k] = -(strips[k % n]!.height - strips[Math.floor(k / n)]!.height) + slide[k]! || 0
  const matches = { ...m.matches, score: back(m.matches.score, 1), slide }
  const turn = (all: ReadonlySet<number>) => new Set([...all].map((k) => (k % n) * n + Math.floor(k / n)))
  const next = { right: turn(said.right), wrong: turn(said.wrong) }
  return { mended: arrange(strips, matches, next), said: next }
}

/** The page as one picture, with the paper that the blades ate left out. */
export function draw({ strips, row, down }: Mended): Picture {
  const top = Math.min(...down)
  const width = row.reduce((n, i) => n + strips[i]!.width, 0)
  const height = Math.max(...row.map((i, k) => strips[i]!.height + down[k]! - top))
  const data = new Uint8ClampedArray(4 * width * height).fill(255)
  let x = 0
  row.forEach((i, k) => {
    const s = strips[i]!
    for (let y = 0; y < s.height; y++) data.set(s.data.subarray(4 * y * s.width, 4 * (y + 1) * s.width), 4 * ((y + down[k]! - top) * width + x))
    x += s.width
  })
  return { width, height, data }
}
