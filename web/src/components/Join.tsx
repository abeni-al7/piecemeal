import { useLayoutEffect, useRef, useState } from 'react'
import type { Laid } from '../lib/usePage.ts'
import type { Other, View } from '../lib/worker.ts'
import { isOpen, JOIN } from '../lib/words.ts'

interface Props {
  laid: Laid
  view: View
  chosen: number
  choose: (join: number) => void
  say: (to: number, right: boolean) => void
}

/** Where along the cut there is most print, as a share of the height. */
function busiest(ink: CanvasRenderingContext2D, x: number, height: number): number {
  const near = 16
  const { data } = ink.getImageData(Math.max(0, x - near), 0, 2 * near, height)
  const dark = new Float64Array(height)
  for (let i = 0; i < data.length; i += 4) if (data[i]! < 130) dark[Math.floor(i / 4 / (2 * near))]!++
  // Ruled lines say little. Words are better to judge by.
  for (let y = 0; y < height; y++) if (dark[y]! > 1.8 * near) dark[y] = 0
  const window = Math.floor(height / 8)
  let sum = 0
  let most = -1
  let at = 0
  for (let y = 0; y < height; y++) {
    sum += dark[y]! - (y >= window ? dark[y - window]! : 0)
    if (sum > most) {
      most = sum
      at = y - window / 2
    }
  }
  return at / height
}

/** Some strips beside each other, as they would lie on the page, and where the cut after `from` is. */
function compose(laid: Laid, turned: boolean, strips: number[], downs: number[], from: number, c: HTMLCanvasElement) {
  const top = Math.min(...downs)
  c.width = strips.reduce((n, i) => n + laid.pieces[i]!.width, 0)
  c.height = Math.max(...strips.map((i, k) => laid.pieces[i]!.height + downs[k]! - top))
  const ink = c.getContext('2d', { willReadFrequently: true })!
  ink.fillStyle = '#fff'
  ink.fillRect(0, 0, c.width, c.height)
  let x = 0
  let cut = 0
  strips.forEach((i, k) => {
    const p = laid.pieces[i]!
    ink.save()
    ink.translate(x + p.width / 2, downs[k]! - top + p.height / 2)
    if (turned) ink.rotate(Math.PI)
    ink.drawImage(p.picture, -p.width / 2, -p.height / 2)
    ink.restore()
    x += p.width
    if (i === from) cut = x
  })
  return { ink, cut }
}

/** The strip on the left of the cut with another one beside it, where that has most print. */
function Choice({ laid, turned, from, other, at }: { laid: Laid; turned: boolean; from: number; other: Other; at: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const whole = document.createElement('canvas')
    compose(laid, turned, [from, other.to], [0, other.down], from, whole)
    const c = canvas.current!
    c.width = whole.width
    c.height = Math.round(whole.width * 1.1)
    const y = Math.max(0, Math.min(whole.height - c.height, at * whole.height - c.height / 2))
    c.getContext('2d')!.drawImage(whole, 0, -y)
  }, [laid, turned, from, other, at])
  return <canvas ref={canvas} />
}

export function Join({ laid, view, chosen, choose, say }: Props) {
  const join = view.joins[chosen]!
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  const [at, setAt] = useState(0.5)

  // The cut with about two strips on each side, so that whole words can be read.
  useLayoutEffect(() => {
    const c = canvas.current!
    const first = Math.max(0, chosen - 1)
    const { ink, cut } = compose(laid, view.turned, view.row.slice(first, chosen + 3), view.down.slice(first, chosen + 3), join.from, c)
    const busy = busiest(ink, cut, c.height)
    c.parentElement!.style.setProperty('--cut', `${(100 * cut) / c.width}%`)
    frame.current!.scrollTop = busy * c.clientHeight - frame.current!.clientHeight / 2
    setAt(busy)
  }, [laid, view, chosen, join])

  const open = view.joins.flatMap((j, i) => (isOpen(j.trust) ? [i] : []))
  const next = open.find((i) => i > chosen) ?? open.find((i) => i !== chosen)
  const words = JOIN[join.trust]
  return (
    <section className="join" aria-labelledby="join">
      <div className="which">
        <button type="button" onClick={() => choose(chosen - 1)} disabled={chosen === 0} aria-label="Join to the left">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12.5 4 6.5 10l6 6" />
          </svg>
        </button>
        <h2 id="join">
          Join {chosen + 1} of {view.joins.length}
        </h2>
        <button type="button" onClick={() => choose(chosen + 1)} disabled={chosen === view.joins.length - 1} aria-label="Join to the right">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m7.5 4 6 6-6 6" />
          </svg>
        </button>
      </div>
      <div className="lens" ref={frame} tabIndex={0} role="group" aria-label="The join close up. Scroll to follow the cut.">
        <div className="slide">
          <canvas ref={canvas} role="img" aria-label={`The cut between the two strips of join ${chosen + 1}`} />
        </div>
      </div>
      <div aria-live="polite">
        <p className="trust">
          <span className="tab is-key" data-trust={join.trust} aria-hidden="true" />
          {words.name}
        </p>
        <p>{words.why}</p>
      </div>
      <div className="say">
        <button type="button" onClick={() => say(join.to, true)} disabled={join.trust === 'said'}>
          They belong together
        </button>
        <button type="button" onClick={() => say(join.to, false)}>
          They do not
        </button>
      </div>
      {join.others.length > 0 && join.trust !== 'said' && (
        <div className="others">
          <h3>Or does one of these follow?</h3>
          <div>
            {join.others.map((o, i) => (
              <button key={o.to} type="button" aria-label={`Put choice ${i + 1} here`} onClick={() => say(o.to, true)}>
                <Choice laid={laid} turned={view.turned} from={join.from} other={o} at={at} />
              </button>
            ))}
          </div>
        </div>
      )}
      {next !== undefined && (
        <button type="button" className="is-link" onClick={() => choose(next)}>
          Go to the next one to check
        </button>
      )}
    </section>
  )
}
