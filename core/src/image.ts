/** Pixels as a canvas gives them: four bytes each, red, green, blue and alpha. */
export interface Picture {
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

/** One strip of paper, upright, with its long cut edges as its left and right sides. */
export interface Strip extends Picture {
  /** Where its middle lay on the scan, how far it was turned, in radians, and which scan it was. */
  at: { scan: number; x: number; y: number; angle: number }
  /** Its brightness, 0 to 1. */
  grey: Float32Array
}

export const brightness = (p: Picture): Float32Array => {
  const out = new Float32Array(p.width * p.height)
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (0.299 * p.data[j]! + 0.587 * p.data[j + 1]! + 0.114 * p.data[j + 2]!) / 255
  return out
}

export const median = (all: ArrayLike<number>): number => {
  const s = Float64Array.from(all).sort()
  return s.length ? s[s.length >> 1]! : NaN
}

/** The colour at a place between pixels, written into `out`. */
export function sample(p: Picture, x: number, y: number, out: Float64Array): void {
  const cx = Math.max(0, Math.min(p.width - 1.001, x))
  const cy = Math.max(0, Math.min(p.height - 1.001, y))
  const x0 = Math.floor(cx)
  const y0 = Math.floor(cy)
  const fx = cx - x0
  const fy = cy - y0
  const i = 4 * (y0 * p.width + x0)
  const j = i + 4 * p.width
  for (let c = 0; c < 3; c++) out[c] = (1 - fy) * ((1 - fx) * p.data[i + c]! + fx * p.data[i + 4 + c]!) + fy * ((1 - fx) * p.data[j + c]! + fx * p.data[j + 4 + c]!)
}

/** Turned by half a circle. */
export function turned(s: Strip): Strip {
  const n = s.width * s.height
  const data = new Uint8ClampedArray(4 * n)
  const grey = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const j = n - 1 - i
    for (let c = 0; c < 4; c++) data[4 * i + c] = s.data[4 * j + c]!
    grey[i] = s.grey[j]!
  }
  return { ...s, data, grey, at: { ...s.at, angle: s.at.angle + Math.PI } }
}
