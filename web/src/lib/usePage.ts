import { useCallback, useEffect, useRef, useState } from 'react'
import type { Answer, Ask, Piece, View } from './worker.ts'

export interface Laid {
  pieces: (Piece & { picture: HTMLCanvasElement })[]
  blank: number
  width: number
  height: number
  /** Counts the pages opened, so that the next one starts afresh. */
  id: number
}
export type Trouble = Extract<Answer, { is: 'trouble' }>['why'] | 'example' | 'broken'

function paint(piece: Piece): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = piece.width
  canvas.height = piece.height
  canvas.getContext('2d')!.putImageData(piece.pixels, 0, 0)
  return canvas
}

/** The worker and what it has last said. */
export function usePage() {
  const worker = useRef<Worker | null>(null)
  const [laid, setLaid] = useState<Laid | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [trouble, setTrouble] = useState<Trouble | null>(null)
  const [isBusy, setBusy] = useState(false)
  /** Addresses of the scans being worked on, to look at meanwhile. */
  const [waiting, setWaiting] = useState<string[]>([])
  const wait = useCallback((scans: Blob[]) => {
    setWaiting((old) => {
      old.forEach((u) => URL.revokeObjectURL(u))
      return scans.map((s) => URL.createObjectURL(s))
    })
  }, [])

  const start = useCallback(() => {
    worker.current?.terminate()
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.is === 'pieces') {
        const { blank, width, height } = data
        const pieces = data.pieces.map((p) => ({ ...p, picture: paint(p) }))
        wait([])
        setView(null)
        setLaid((old) => ({ pieces, blank, width, height, id: (old?.id ?? 0) + 1 }))
        return
      }
      setBusy(false)
      if (data.is === 'view') setView(data.view)
      else if (data.is === 'trouble') {
        wait([])
        setTrouble(data.why)
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(data.picture)
        a.download = 'page.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
      }
    }
    w.onerror = () => {
      setBusy(false)
      wait([])
      setTrouble('broken')
    }
    worker.current = w
  }, [wait])
  useEffect(() => {
    start()
    return () => worker.current?.terminate()
  }, [start])

  const ask = useCallback((a: Ask) => {
    setBusy(true)
    setTrouble(null)
    worker.current!.postMessage(a)
  }, [])
  const open = useCallback(
    (scans: Blob[]) => {
      // A new scan does not wait for the last one.
      start()
      wait(scans)
      ask({ do: 'open', scans })
    },
    [ask, start, wait],
  )
  const openExample = useCallback(async () => {
    setBusy(true)
    setTrouble(null)
    try {
      const answer = await fetch('/example.jpg')
      if (!answer.ok) throw new Error(String(answer.status))
      open([await answer.blob()])
    } catch {
      setBusy(false)
      setTrouble('example')
    }
  }, [open])
  return { laid, view, waiting, trouble, isBusy, ask, open, openExample }
}
