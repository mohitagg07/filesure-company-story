import { useEffect, useState, useRef } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  Files,
  Menu,
  X,
  TriangleAlert,
  UsersRound,
  Landmark,
} from 'lucide-react'
import type { Note } from './lib/normalize'
import type { Report } from './lib/report'
import { compact, dateText } from './lib/format'
import { Financials } from './Financials'
import { Timeline, DataNotes } from './History'
import { Sources } from './Sources'

const sections = [
  ['overview', 'Overview'],
  ['financials', 'Financials'],
  ['timeline', 'Timeline'],
  ['notes', 'Data notes'],
]
function CompanyName({ name }: { name: string }) {
  const [expanded, setExpanded] = useState(false)
  // Bound the default height even for an unbroken name. Slice by code point.
  const preview = Array.from(name).slice(0, 56).join('')
  return (
    <>
      <h1 id="company-name">{expanded || preview === name ? name : preview + '…'}</h1>
      {preview !== name && (
        <button
          className="link expand"
          aria-controls="company-name"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Show less' : 'Show full company name'}
        </button>
      )}
    </>
  )
}

export function Page({ report: r }: { report: Report }) {
  const [request, setRequest] = useState<{ note: Note }>()
  const showNote = (note: Note) => setRequest({ note })
  const empty = r.raw.length === 0
  const [selection, setSelection] = useState<{ rows: number[]; browse: boolean } | null>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  function open(records: number[], browse = false) {
    returnTo.current = document.activeElement as HTMLElement
    setSelection({ rows: records, browse })
  }
  function close() {
    setSelection(null)
    requestAnimationFrame(() => returnTo.current?.focus())
  }
  const [menu, setMenu] = useState(false)
  const [current, setCurrent] = useState('overview')
  const inc = r.initial
  const reviews = r.notes.filter((n) => n.kind === 'Verify')
  useEffect(() => {
    document.title = r.name + ' · FileSure'
    if (empty) return
    function scroll() {
      const section = sections.findLast(
        ([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 125,
      )
      setCurrent(
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3 &&
          window.scrollY > 0
          ? 'notes'
          : (section?.[0] ?? 'overview'),
      )
    }
    scroll()
    window.addEventListener('scroll', scroll, { passive: true })
    return () => window.removeEventListener('scroll', scroll)
  }, [r, empty])
  return (
    <>
      <a href="#overview" className="skip">
        Skip to company report
      </a>
      <header
        onKeyDown={(e) => {
          if (e.key === 'Escape' && menu) {
            setMenu(false)
            e.currentTarget.querySelector<HTMLButtonElement>('.menu')?.focus()
          }
        }}
      >
        <div className="wrap top">
          <a href="#overview" className="brand" onClick={() => setMenu(false)}>
            <img alt="" src="./mark.svg" />
            FILESURE
          </a>
          {!empty && (
            <>
              <button
                className="menu icon"
                aria-label="Sections"
                aria-expanded={menu}
                aria-controls="sections"
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
              <nav aria-label="Company report" id="sections" className={menu ? 'show' : ''}>
                {sections.map(([id, label]) => (
                  <a
                    key={id}
                    href={'#' + id}
                    aria-current={current === id ? 'location' : undefined}
                    onClick={() => setMenu(false)}
                  >
                    {label}
                  </a>
                ))}
              </nav>
              <button
                className="outline"
                onClick={() => {
                  setMenu(false)
                  open(
                    r.raw.map((_, i) => i),
                    true,
                  )
                }}
              >
                <Files size={16} />
                Source filings
              </button>
            </>
          )}
        </div>
      </header>
      <main id="overview">
        <div className="intro">
          <div className="wrap mast">
            <div className="eyebrow">
              Company story{' '}
              {r.firstDate && (
                <span>
                  · &nbsp;{r.firstDate.slice(0, 4)}
                  {r.lastDate?.slice(0, 4) !== r.firstDate.slice(0, 4) &&
                    ' – ' + r.lastDate?.slice(0, 4)}
                </span>
              )}
              {reviews.length > 0 && (
                <button className="reviewLink" onClick={() => showNote(reviews[0])}>
                  <TriangleAlert size={14} />
                  {reviews.length} to verify
                </button>
              )}
            </div>
            <CompanyName name={r.name} />
            {inc && (
              <button
                title="View incorporation filing"
                className="meta"
                onClick={() => open(inc.rows)}
              >
                <span>
                  <CalendarDays />
                  Incorporation filed {dateText(inc.date)}
                </span>
                {inc.amount !== undefined && (
                  <span>
                    <Landmark />
                    {compact(inc.amount)} initial capital
                  </span>
                )}
                {!!inc.directors?.length && (
                  <span>
                    <UsersRound />
                    {inc.directors.length} initial director{inc.directors.length === 1 ? '' : 's'}
                  </span>
                )}
                <ArrowUpRight aria-hidden="true" className="metaArrow" />
              </button>
            )}
            {!empty && (
              <div className="story">
                {r.story.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => open(s.rows)}
                    aria-label={s.label + '. ' + s.text + ' View supporting filings'}
                  >
                    <b>{s.label}</b>
                    <span>{s.text}</span>
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </button>
                ))}
                {!r.story.length &&
                  (r.events.length
                    ? 'See the filing history and data notes for the available records.'
                    : 'No usable filings available.')}
              </div>
            )}
          </div>
        </div>
        <div className="wrap">
          {r.raw.length > 0 ? (
            <>
              <Financials report={r} open={open} showNote={showNote} />
              <Timeline report={r} open={open} />
              <DataNotes report={r} open={open} request={request} />
            </>
          ) : (
            <section>
              <h2>No filings available</h2>
              <p>
                The supplied file contains no filings. Revenue, profit and company events are
                unavailable.
              </p>
            </section>
          )}
          <footer>
            <span>{r.notice || 'Based on the supplied filing extract.'}</span>
            {!empty && (
              <a className="link" href="#overview">
                Back to top ↑
              </a>
            )}
          </footer>
        </div>
      </main>
      {selection && <Sources report={r} {...selection} close={close} />}
    </>
  )
}
