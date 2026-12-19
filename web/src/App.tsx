import { useEffect, useRef, useState } from 'react'
import { Join } from './components/Join.tsx'
import { Table } from './components/Table.tsx'
import { usePage } from './lib/usePage.ts'
import { count, isOpen, JOIN, TROUBLE } from './lib/words.ts'

const KEY = ['sure', 'likely', 'guess', 'said'] as const

export function App() {
  const { laid, view, waiting, trouble, isBusy, ask, open, openExample } = usePage()
  const [asScanned, setAsScanned] = useState(true)
  const [chosen, setChosen] = useState(0)
  const [isOver, setOver] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => void openExample(), [openExample])

  // A new page is seen as it was scanned for a moment, and then goes together.
  const id = laid?.id
  const isReady = !!view
  useEffect(() => {
    setAsScanned(true)
    if (!isReady) return
    const t = setTimeout(() => setAsScanned(false), 700)
    return () => clearTimeout(t)
  }, [id, isReady])
  useEffect(() => {
    if (!view) return setChosen(0)
    const first = view.joins.findIndex((j) => isOpen(j.trust))
    setChosen((c) => (c === 0 && first > 0 ? first : Math.min(c, view.joins.length - 1)))
    // Only a new page moves the view to its first open join.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isReady])

  const give = (files: FileList | null) => {
    if (files?.length) open([...files])
  }
  const doubts = view?.joins.filter((j) => isOpen(j.trust)).length ?? 0
  const title = !view || waiting.length ? (isBusy ? 'Putting the strips in order' : 'Put a shredded page back together') : doubts ? `${count(view.row.length, 'strip')} back together, ${count(doubts, 'join')} to check` : `${count(view.row.length, 'strip')} back together`
  const join = view?.joins[chosen]

  return (
    <div
      className="app"
      data-over={isOver || undefined}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        give(e.dataTransfer.files)
      }}
    >
      <header>
        <p className="name">Piecemeal</p>
        <button type="button" className="is-main" onClick={() => picker.current!.click()}>
          Open a scan of strips
        </button>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            give(e.target.files)
            e.target.value = ''
          }}
        />
        <button type="button" onClick={() => ask({ do: 'save' })} disabled={!view || isBusy}>
          Save the page
        </button>
      </header>
      <main>
        <div className="says">
          <h1 aria-live="polite">{title}</h1>
          <p>Lay the strips on coloured card, in any order, either way up and not touching. Scan them at 300 dpi. Nothing is uploaded.</p>
          {trouble && (
            <p className="trouble" role="alert">
              {TROUBLE[trouble]}
            </p>
          )}
        </div>
        {waiting.length > 0 && (
          <div className="waiting">
            {waiting.map((u) => (
              <img key={u} src={u} alt="The scan that is being worked on" />
            ))}
          </div>
        )}
        {laid && !waiting.length && (
          <div className="desk">
            <div className="sheet">
              <div className="tools">
                <div className="two" role="group" aria-label="What to show">
                  <button type="button" aria-pressed={asScanned} onClick={() => setAsScanned(true)}>
                    As scanned
                  </button>
                  <button type="button" aria-pressed={!asScanned} disabled={!view} onClick={() => setAsScanned(false)}>
                    Back together
                  </button>
                </div>
                <button type="button" disabled={!view || isBusy} onClick={() => ask({ do: 'turn' })}>
                  Turn the page round
                </button>
                <button type="button" disabled={!view?.canUndo || isBusy} onClick={() => ask({ do: 'undo' })}>
                  Undo
                </button>
              </div>
              <Table laid={laid} view={view} asScanned={asScanned} chosen={chosen} choose={setChosen} />
              {laid.blank > 0 && <p className="note">{count(laid.blank, 'strip has', 'strips have')} nothing printed on {laid.blank === 1 ? 'it' : 'them'} and {laid.blank === 1 ? 'is' : 'are'} left out.</p>}
              <ul className="key" aria-label="What the tabs mean">
                {KEY.map((t) => (
                  <li key={t}>
                    <span className="tab is-key" data-trust={t} aria-hidden="true" />
                    {t === 'guess' ? 'A guess, or no fit' : t === 'likely' ? 'Likely, worth a look' : JOIN[t].name}
                  </li>
                ))}
              </ul>
            </div>
            {view && join && <Join laid={laid} view={view} chosen={chosen} choose={setChosen} say={(to, right) => ask({ do: 'say', from: join.from, to, right })} />}
          </div>
        )}
      </main>
      <footer>
        <p>
          For strips, not for the small pieces of a cross-cut shredder. The example was shredded by a program. <a href="https://github.com/abeni-al7/piecemeal">Source and measurements</a>
        </p>
      </footer>
    </div>
  )
}
