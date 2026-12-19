// A shredder, for trying the mending on a page whose order is known.

import { sample, type Picture } from './image.ts'

export interface Shredding {
  strips: number
  /** Paper lost at each cut, in pixels. */
  lost: number
  /** The largest angle at which a strip is laid down, in degrees. */
  askew: number
  /** Grain of the scanner, as a share of white. */
  grain: number
  seed: number
  ground: [number, number, number]
}
export const SHREDDING: Shredding = { strips: 36, lost: 1, askew: 2, grain: 0.02, seed: 1, ground: [44, 110, 140] }

/** The scan of the strips laid side by side in a wrong order, some upside down, and the order they came from. */
export function shred(page: Picture, how: Partial<Shredding> = {}): { scan: Picture; truth: { strip: number; turned: boolean }[] } {
  const { strips, lost, askew, grain, seed, ground } = { ...SHREDDING, ...how }
  let state = seed * 7919 + 13
  const rnd = () => ((state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff)
  const each = page.width / strips
  const wide = each - lost
  const deal = Array.from({ length: strips }, (_, i) => i)
  for (let i = strips - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[deal[i], deal[j]] = [deal[j]!, deal[i]!]
  }
  const lean = (askew * Math.PI) / 180
  const room = Math.ceil(wide + 2 * Math.sin(lean) * (page.height / 2) + 8)
  const margin = 30
  const width = room * strips + 2 * margin
  const height = Math.ceil(page.height + 2 * margin + 20)
  const data = new Uint8ClampedArray(4 * width * height)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = ground[0]
    data[i + 1] = ground[1]
    data[i + 2] = ground[2]
    data[i + 3] = 255
  }
  const pixel = new Float64Array(3)
  const truth = deal.map((strip, place) => {
    const angle = (2 * rnd() - 1) * lean
    const isTurned = rnd() < 0.5
    const cx = margin + room * (place + 0.5) + (rnd() - 0.5) * 3
    const cy = height / 2 + (rnd() - 0.5) * 16
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    for (let y = 0; y < height; y++)
      for (let x = Math.floor(cx - room / 2 - 2); x < cx + room / 2 + 2; x++) {
        if (x < 0 || x >= width) continue
        const [dx, dy] = [x - cx, y - cy]
        const u = dx * sin + dy * cos
        const v = dx * cos - dy * sin
        // How much of this pixel is paper.
        const cover = Math.max(0, Math.min(1, wide / 2 - Math.abs(v) + 0.5)) * Math.max(0, Math.min(1, page.height / 2 - Math.abs(u) + 0.5))
        if (!cover) continue
        const way = isTurned ? -1 : 1
        sample(page, (strip + 0.5) * each + way * v - 0.5, page.height / 2 + way * u - 0.5, pixel)
        const i = 4 * (y * width + x)
        for (let c = 0; c < 3; c++) data[i + c] = cover * pixel[c]! + (1 - cover) * data[i + c]!
      }
    return { strip, turned: isTurned }
  })
  if (grain)
    for (let i = 0; i < data.length; i += 4) {
      const g = (rnd() + rnd() + rnd() - 1.5) * grain * 255
      for (let c = 0; c < 3; c++) data[i + c] = data[i + c]! + g
    }
  return { scan: { width, height, data }, truth }
}
