// Finds and orders the strips away from the page, and remembers every step so that it can be taken back.

import { arrange, draw, findStrips, mend, NOTHING, turnPage, type Mended, type Picture, type Said, type Strip, type Trust } from '@piecemeal/core'

export type Ask = { do: 'open'; scans: Blob[] } | { do: 'say'; from: number; to: number; right: boolean } | { do: 'turn' } | { do: 'undo' } | { do: 'save' }

/** A strip as it lay on the scan. */
export interface Piece {
  width: number
  height: number
  x: number
  y: number
  angle: number
  pixels: ImageData
}

/** Another strip that could follow, and how far it is moved down for that. */
export interface Other {
  to: number
  down: number
}

export interface View {
  row: number[]
  down: number[]
  joins: { from: number; to: number; trust: Trust; others: Other[] }[]
  /** Whether the page has been turned round since it was put together. */
  turned: boolean
  canUndo: boolean
}

export type Answer =
  | { is: 'pieces'; pieces: Piece[]; blank: number; width: number; height: number }
  | { is: 'view'; view: View }
  | { is: 'saved'; picture: Blob }
  | { is: 'trouble'; why: 'unreadable' | 'none' | 'few' }

interface State {
  mended: Mended
  said: Said
  turned: boolean
}
let states: State[] = []

const send = (a: Answer) => postMessage(a)

const OTHERS = 4

function othersFor(from: number, to: number, { mended, said }: State): Other[] {
  const { n, score, slide } = mended.matches
  return Array.from({ length: n }, (_, i) => i)
    .filter((i) => i !== from && i !== to && !said.wrong.has(from * n + i))
    .sort((a, b) => score[from * n + b]! - score[from * n + a]!)
    .slice(0, OTHERS)
    .map((i) => ({ to: i, down: slide[from * n + i]! }))
}

function show(): void {
  const now = states[states.length - 1]!
  const { mended, turned } = now
  const joins = mended.joins.map(({ from, to, trust }) => ({ from, to, trust, others: othersFor(from, to, now) }))
  send({ is: 'view', view: { row: mended.row, down: mended.down, joins, turned, canUndo: states.length > 1 } })
}

/** A4 at 300 dots an inch and somewhat more. Larger scans only take longer. */
const LARGEST = 18e6

async function read(scan: Blob): Promise<Picture> {
  const bitmap = await createImageBitmap(scan)
  const scale = Math.min(1, Math.sqrt(LARGEST / (bitmap.width * bitmap.height)))
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale))
  const ink = canvas.getContext('2d', { willReadFrequently: true })!
  ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return ink.getImageData(0, 0, canvas.width, canvas.height)
}

const pixels = (p: Picture) => new ImageData(new Uint8ClampedArray(p.data), p.width, p.height)

async function open(scans: Blob[]): Promise<void> {
  let pictures: Picture[]
  try {
    pictures = await Promise.all(scans.map(read))
  } catch {
    return send({ is: 'trouble', why: 'unreadable' })
  }
  const strips: Strip[] = pictures.flatMap((p, i) => findStrips(p, i))
  if (!strips.length) return send({ is: 'trouble', why: 'none' })
  const { mended, blank } = mend(strips)
  if (mended.strips.length < 2) return send({ is: 'trouble', why: 'few' })
  // Scans are shown side by side.
  const left = pictures.map((_, i) => pictures.slice(0, i).reduce((n, p) => n + p.width, 0))
  const pieces = mended.strips.map((s) => ({ width: s.width, height: s.height, x: left[s.at.scan]! + s.at.x, y: s.at.y, angle: s.at.angle, pixels: pixels(s) }))
  states = [{ mended, said: NOTHING, turned: false }]
  send({ is: 'pieces', pieces, blank: blank.length, width: pictures.reduce((n, p) => n + p.width, 0), height: Math.max(...pictures.map((p) => p.height)) })
  show()
}

function say(from: number, to: number, isRight: boolean): void {
  const now = states[states.length - 1]!
  const n = now.mended.strips.length
  const right = new Set(now.said.right)
  const wrong = new Set(now.said.wrong)
  const k = from * n + to
  // A strip has one neighbour on each side, so a new answer takes the place of an older one.
  if (isRight) for (const old of right) if (Math.floor(old / n) === from || old % n === to) right.delete(old)
  ;(isRight ? right : wrong).add(k)
  ;(isRight ? wrong : right).delete(k)
  const said = { right, wrong }
  states.push({ ...now, said, mended: arrange(now.mended.strips, now.mended.matches, said) })
  show()
}

async function save(): Promise<void> {
  const page = draw(states[states.length - 1]!.mended)
  const canvas = new OffscreenCanvas(page.width, page.height)
  canvas.getContext('2d')!.putImageData(pixels(page), 0, 0)
  send({ is: 'saved', picture: await canvas.convertToBlob({ type: 'image/png' }) })
}

onmessage = ({ data }: MessageEvent<Ask>) => {
  if (data.do === 'open') void open(data.scans)
  else if (data.do === 'say') say(data.from, data.to, data.right)
  else if (data.do === 'save') void save()
  else if (data.do === 'undo') {
    if (states.length > 1) states.pop()
    show()
  } else {
    const now = states[states.length - 1]!
    states.push({ ...turnPage(now.mended, now.said), turned: !now.turned })
    show()
  }
}
