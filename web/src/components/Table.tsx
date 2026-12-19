import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Laid } from '../lib/usePage.ts'
import type { View } from '../lib/worker.ts'

interface Props {
  laid: Laid
  view: View | null
  /** Show the strips as they were scanned. */
  asScanned: boolean
  chosen: number
  choose: (join: number) => void
}

/** Puts a canvas that already exists into the page. */
function Strip({ picture, place }: { picture: HTMLCanvasElement; place: string }) {
  const at = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => at.current!.replaceChildren(picture), [picture])
  return <div ref={at} className="strip" style={{ width: picture.width, height: picture.height, transform: place }} />
}

/** Room above the page for the tabs, in pixels. */
const HEAD = 26

export function Table({ laid, view, asScanned, chosen, choose }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWide(e!.contentRect.width))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])

  // Every strip is drawn once at its own size, and only ever moved, turned and scaled.
  const isScan = asScanned || !view
  const places = new Array<string>(laid.pieces.length)
  const cuts: number[] = []
  let height: number
  if (isScan) {
    const s = wide / laid.width
    height = laid.height * s
    laid.pieces.forEach((p, i) => (places[i] = `translate(${p.x * s - p.width / 2}px, ${p.y * s - p.height / 2}px) rotate(${-p.angle}rad) scale(${s})`))
  } else {
    const width = view.row.reduce((n, i) => n + laid.pieces[i]!.width, 0)
    const s = Math.min(wide / width, 1)
    const top = Math.min(...view.down)
    height = HEAD + Math.max(...view.row.map((i, k) => laid.pieces[i]!.height + view.down[k]! - top)) * s
    let x = (wide / s - width) / 2
    view.row.forEach((i, k) => {
      const p = laid.pieces[i]!
      if (k) cuts.push(x * s)
      const cx = (x + p.width / 2) * s
      const cy = HEAD + (view.down[k]! - top + p.height / 2) * s
      places[i] = `translate(${cx - p.width / 2}px, ${cy - p.height / 2}px) rotate(${view.turned ? Math.PI : 0}rad) scale(${s})`
      x += p.width
    })
  }

  const pick = (e: React.MouseEvent) => {
    if (!cuts.length) return
    const x = e.clientX - box.current!.getBoundingClientRect().left
    choose(cuts.reduce((best, c, i) => (Math.abs(c - x) < Math.abs(cuts[best]! - x) ? i : best), 0))
  }

  return (
    <div ref={box} className="table" data-scan={isScan || undefined} style={{ height }} onClick={pick}>
      {wide > 0 && laid.pieces.map((p, i) => <Strip key={`${laid.id} ${i}`} picture={p.picture} place={places[i]!} />)}
      {cuts.map((x, i) => (
        <span key={i} aria-hidden="true" className="tab" data-trust={view!.joins[i]!.trust} data-chosen={i === chosen || undefined} style={{ left: x }} />
      ))}
      {cuts.length > 0 && <span aria-hidden="true" className="cut" style={{ left: cuts[chosen] }} />}
    </div>
  )
}
