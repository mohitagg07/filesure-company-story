import { useState, useRef, useLayoutEffect } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  CircleCheck,
  Info,
  TriangleAlert,
  CircleDashed,
} from 'lucide-react'
import type { Report } from './lib/report'
import { group, type Note } from './lib/normalize'
import { short, dateText } from './lib/format'
import type { OpenSource } from './Financials'

import { describe } from './lib/presentation'
type Props = { report: Report; open: OpenSource }
export function Timeline({ report, open }: Props) {
  const [count, setCount] = useState(24)
  const [reverse, setReverse] = useState(false)
  const [corporate, setCorporate] = useState(false)
  const events = corporate
    ? report.events.filter((f) => !['Accounts', 'Annual return'].includes(f.form))
    : report.events
  const all = reverse
    ? [...events.filter((e) => e.date).reverse(), ...events.filter((e) => !e.date)]
    : events
  const groups = group(all.slice(0, count), (f) => f.date?.slice(0, 4) ?? 'Undated')
  const check = new Set(
    report.notes.filter((n) => n.kind === 'Verify').flatMap((n) => n.affected ?? n.rows),
  )
  const revised = new Set(
    report.notes.filter((n) => n.comparison === 'revision').flatMap((n) => n.rows),
  )
  return (
    <section id="timeline">
      <div className="row heading">
        <h2>Filing timeline</h2>
        <button
          className="link"
          onClick={() => {
            setReverse(!reverse)
            setCount(24)
          }}
        >
          {reverse ? 'Newest first ↓' : 'Oldest first ↑'}
        </button>
      </div>
      <div className="row timelineTools">
        <p>Grouped by filing year. FY shows the reporting period.</p>
        <label>
          <input
            type="checkbox"
            checked={corporate}
            onChange={(e) => {
              setCorporate(e.target.checked)
              setCount(24)
            }}
          />
          Corporate events only
        </label>
      </div>
      {!all.length && <p>No usable events.</p>}
      {[...groups].map(([year, items]) => (
        <div className="timelineYear" key={year}>
          <h3>{year}</h3>
          <div>
            {items.map((f) => {
              const { title, detail } = describe(f)
              return (
                <button className="event" key={f.id} onClick={() => open(f.rows)}>
                  <span className="date">{dateText(f.date)}</span>
                  <span>
                    <b>{short(title)}</b>
                    <span>{short(detail)}</span>
                    {!f.revised && revised.has(f.rows[0]) && (
                      <small>Later revised · Compare statements</small>
                    )}
                    {f.rows.length > 1 && <small>{f.rows.length} source rows · Counted once</small>}
                  </span>
                  <span className="eventID">
                    {f.rows.some((i) => check.has(i)) && (
                      <TriangleAlert className="warn" aria-label="Check filing" size={14} />
                    )}
                    {short(f.id)} <ArrowUpRight size={14} />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {count < all.length && (
        <button className="outline" onClick={() => setCount(count + 24)}>
          More filings
        </button>
      )}
    </section>
  )
}
const kinds = [
  ['Verify', 'Needs verification', TriangleAlert],
  ['Unavailable', 'Unavailable information', CircleDashed],
  ['Resolved', 'Automatically resolved', CircleCheck],
  ['Context', 'Reporting context', Info],
] as const

export function DataNotes({ report, open, request }: Props & { request?: { note: Note } }) {
  const target = useRef<HTMLElement>(null)
  // A fresh request also works when a reader closes the group and clicks again.
  useLayoutEffect(() => {
    const article = target.current
    if (!article || !request) return
    const group = article.closest('details')
    if (group) group.open = true
    article.focus({ preventScroll: true })
    article.scrollIntoView({ block: 'start' })
  }, [request])
  const [limit, setLimit] = useState(15)
  return (
    <section id="notes">
      <h2>Data notes</h2>
      <p>How we handled missing information, conflicting filings and unusual values.</p>
      {kinds.map(([key, label, Icon]) => {
        const items = report.notes.filter((n) => n.kind === key)
        const visible = items.filter((item, i) => i < limit || request?.note === item)
        return (
          items.length > 0 && (
            <details className="notes" key={key} open={key === 'Verify'}>
              <summary>
                <Icon size={19} className={key === 'Verify' ? 'warn' : ''} />
                {label} <span>{items.length}</span>
                <ChevronDown size={18} />
              </summary>
              {visible.map((n, i) => (
                <article key={i} ref={request?.note === n ? target : undefined} tabIndex={-1}>
                  <h3>{n.title}</h3>
                  <p>{n.text}</p>
                  {n.guidance && (
                    <p className="guidance">
                      <b>What to check</b> {n.guidance}
                    </p>
                  )}
                  {!!n.rows.length && (
                    <button
                      className="link"
                      onClick={() => open(n.rows, !n.comparison && n.rows.length > 3)}
                    >
                      {n.comparison === 'revision'
                        ? 'Compare statements'
                        : n.comparison === 'scale'
                          ? 'Compare financial years'
                          : n.comparison === 'duplicate'
                            ? 'Compare source rows'
                            : 'Inspect ' +
                              (n.rows.length === 1 ? 'record' : n.rows.length + ' records')}{' '}
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </article>
              ))}
              {items.length > limit && (
                <button className="link" onClick={() => setLimit(limit + 15)}>
                  More notes
                </button>
              )}
            </details>
          )
        )
      })}
    </section>
  )
}
