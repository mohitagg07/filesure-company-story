import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Download, Search, X } from 'lucide-react'
import type { Report } from './lib/report'
import { str, isObject, parseFY } from './lib/normalize'
import { short, dateText, fy } from './lib/format'
import { FilingDetails } from './FilingDetails'
import './sources.css'

type Props = { report: Report; rows: number[]; browse: boolean; close: () => void }

export function Sources({ report, rows, browse, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(20)
  const [selected, setSelected] = useState<number>()
  const lastResult = useRef<number>(undefined)
  const list = browse && selected === undefined

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.scrollTop = 0
    if (lastResult.current === undefined) return
    const target = list ? '[data-row="' + lastResult.current + '"]' : '.back'
    dialog.querySelector<HTMLElement>(target)?.focus()
  }, [list])

  const records = useMemo(
    () =>
      rows.map((i) => {
        const r = report.raw[i]
        const label = isObject(r)
          ? [str(r.id), str(r.form), str(r.filed), str(r.financial_year)]
              .filter(Boolean)
              .join(' · ')
          : ''
        return {
          i,
          label: label || 'Incomplete record',
          year: isObject(r) ? parseFY(r.financial_year) : undefined,
        }
      }),
    [rows, report],
  )
  const search = query.trim().toLowerCase()
  const year = parseFY(search.replace(/^fy\s*/, ''))
  const data = search
    ? records.filter(
        (d) => d.label.toLowerCase().includes(search) || (year !== undefined && d.year === year),
      )
    : records

  return (
    <dialog
      ref={ref}
      aria-labelledby="drawer-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="drawer">
        <div className="drawerTop row">
          <h2 id="drawer-title">{list ? 'Source filings' : 'Filing details'}</h2>
          <button className="icon" aria-label="Close sources" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {selected !== undefined && (
          <button className="link back" onClick={() => setSelected(undefined)}>
            <ArrowLeft size={16} /> Back to results
          </button>
        )}
        {list ? (
          <>
            <label className="search">
              <Search size={18} />
              <input
                aria-label="Search filings"
                placeholder="Search ID, form, date or FY"
                value={query}
                onChange={(e) => {
                  setLimit(20)
                  setQuery(e.target.value)
                }}
              />
            </label>
            <p role="status" className="resultCount">
              {data.length
                ? data.length + ' of ' + rows.length + ' source rows'
                : 'No matching filings.'}
            </p>
            {data.slice(0, limit).map(({ i, label }) => {
              const f = report.sources[i]
              return (
                <button
                  key={i}
                  data-row={i}
                  className="result"
                  onClick={() => {
                    lastResult.current = i
                    setSelected(i)
                  }}
                >
                  <span>
                    <b>
                      {f ? short(f.form) : short(label)}
                      {f?.year ? ' · FY ' + fy(f.year) : ''}
                    </b>
                    <small>
                      Row {i + 1}
                      {f ? ' · ' + dateText(f.date) : ''}
                    </small>
                  </span>
                  <span>{f && short(f.id)}</span>
                  <ChevronRight size={16} />
                </button>
              )
            })}
            {data.length > limit && (
              <button className="outline" onClick={() => setLimit(limit + 20)}>
                More records
              </button>
            )}
          </>
        ) : (
          <FilingDetails
            key={selected}
            report={report}
            selection={selected === undefined ? rows : [selected]}
          />
        )}
        <a className="link download" href="./filings.json" download="filings.json">
          <Download size={16} /> Download original JSON · All filings
        </a>
      </div>
    </dialog>
  )
}
