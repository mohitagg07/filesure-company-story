import { useState } from 'react'
import {
  ChartColumn,
  Table2,
  TriangleAlert,
  ChevronDown,
  FileText,
  ArrowUpRight,
} from 'lucide-react'
import type { Report } from './lib/report'
import type { Note } from './lib/normalize'
import type { Period } from './lib/analyze'
import { money, compact, marginText, fy } from './lib/format'

export type OpenSource = (rows: number[], browse?: boolean) => void
const status = (p: Period) =>
  p.state === 'missing' ? 'No accounts' : p.warning || (p.account?.revised ? 'Revised' : '')
const chartUnits = [
  [1e12, '₹ trillion'],
  [1e9, '₹ billion'],
  [1e7, '₹ crore'],
  [1e5, '₹ lakh'],
  [1e3, '₹ thousand'],
] as const
function axis(periods: Period[], key: 'profit' | 'revenue') {
  const values = periods.map((p) => p[key] ?? 0)
  const high = Math.max(0, ...values),
    low = Math.min(0, ...values)
  const extent = Math.max(high, -low) || 1
  const [unit, label] = chartUnits.find(
    ([threshold]) =>
      extent >= threshold && (threshold !== 1e7 || key === 'revenue' || extent >= 1e8),
  ) ?? [1, '₹']
  const scale = 10 ** Math.floor(Math.log10(extent / 3))
  const step =
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => 3 * x * scale >= extent) ?? 10) * scale
  const max = high ? Math.ceil(high / step) * step : step
  const min = Math.floor(low / step) * step
  const position = (n: number) => ((n - min) / (max - min)) * 100
  const ticks = Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, i) => (Math.round(min / step) + i) * step,
  )
  return {
    unit,
    ticks,
    position,
    label,
    number: (n: number) =>
      (n / unit).toLocaleString('en-IN', {
        maximumFractionDigits: Math.abs(n / unit) < 0.01 ? 6 : 2,
      }),
  }
}

function Plot({
  periods,
  metric,
  selected,
  select,
}: {
  periods: Period[]
  metric: 'revenue' | 'profit'
  selected: number
  select: (y: number) => void
}) {
  const a = axis(periods, metric)
  const title = metric === 'revenue' ? 'Revenue' : 'Profit'
  return (
    <div className={'plot ' + metric}>
      <div className="plotTitle">
        <i />
        {title}
        <span>{a.label}</span>
      </div>
      <div className="field">
        {a.ticks.map((t) => (
          <div
            key={t}
            style={{ bottom: a.position(t) + '%' }}
            className={t === 0 ? 'rule zero' : 'rule'}
          >
            <span>{a.number(t)}</span>
          </div>
        ))}
        {periods.map((p) => {
          const v = p[metric],
            down = v !== undefined && v < 0,
            flagged = !!p.warning
          const bottom = a.position(Math.min(0, v ?? 0))
          const value = v === undefined ? 'unavailable' : money(v)
          return (
            <button
              key={p.year}
              className={`column ${flagged ? 'flagged' : ''} ${down ? 'negative' : ''}`}
              aria-label={`FY ${fy(p.year)}, ${title} ${value} ${status(p)}`}
              aria-pressed={selected === p.year}
              onClick={() => select(p.year)}
            >
              {v === undefined ? (
                <span className="gap">
                  <span>—</span>
                </span>
              ) : (
                <span
                  className="bar"
                  style={{
                    bottom: bottom + '%',
                    height: Math.abs(a.position(v) - a.position(0)) + '%',
                    minHeight: v === 0 ? 0 : 2,
                  }}
                >
                  <svg aria-hidden="true" width="100%" height="100%">
                    <rect width="100%" height="100%" fill="currentColor" />
                  </svg>
                  <span className={v === 0 ? 'barLabel actualZero' : 'barLabel'}>
                    {a.number(v)}
                  </span>
                </span>
              )}
              {metric === 'profit' && (
                <span className="year">
                  <span>{fy(p.year)}</span>
                  <b>{String(p.year + 1).slice(-2)}</b>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type ShowNote = (note: Note) => void

function Table({
  periods,
  open,
  showNote,
}: {
  periods: Period[]
  open: OpenSource
  showNote: ShowNote
}) {
  return (
    <div className="scroll">
      <table>
        <caption>
          Amounts in rupees. Select a year for sources. A dash means unavailable or undefined. Zero
          is shown as ₹0.
        </caption>
        <thead>
          <tr>
            <th scope="col">FY</th>
            <th scope="col">Revenue</th>
            <th scope="col">Profit / loss</th>
            <th scope="col">Margin</th>
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.year}>
              <th scope="row">
                {p.rows.length ? (
                  <button className="link" onClick={() => open(p.rows)}>
                    {fy(p.year)} <ArrowUpRight size={13} />
                  </button>
                ) : (
                  fy(p.year)
                )}
                {p.issue ? (
                  <button
                    className={p.warning ? 'warn reason' : 'reason'}
                    onClick={() => showNote(p.issue!)}
                  >
                    {status(p)}
                  </button>
                ) : (
                  status(p) && <small>{status(p)}</small>
                )}
              </th>
              <td>{money(p.revenue)}</td>
              <td className={(p.profit ?? 0) < 0 ? 'red' : ''}>
                {money(p.profit)}
                <small className="inlineMargin">Margin {marginText(p.margin)}</small>
              </td>
              <td>{marginText(p.margin)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Financials({
  report,
  open,
  showNote,
}: {
  report: Report
  open: OpenSource
  showNote: ShowNote
}) {
  const { periods, latest } = report
  const [table, setTable] = useState(false)
  const [year, setYear] = useState(latest?.year ?? periods.at(-1)?.year)
  const index = periods.findIndex((p) => p.year === year)
  const active = periods[index]
  const end = periods.length - Math.floor((periods.length - 1 - index) / 9) * 9
  const start = Math.max(0, end - 9)
  const visible = periods.slice(start, end)
  const flags = visible.filter((p) => p.issue)
  return (
    <section id="financials">
      <div className="row heading">
        <h2 aria-label="Financial performance">
          Financial<span className="fullword"> performance</span>
          <span className="shortword">s</span>
        </h2>
        {!!active && (
          <div className="switch" role="group" aria-label="Financial view">
            <button aria-pressed={!table} onClick={() => setTable(false)}>
              <ChartColumn />
              Chart
            </button>
            <button aria-pressed={table} onClick={() => setTable(true)}>
              <Table2 />
              Table
            </button>
          </div>
        )}
      </div>
      {!active ? (
        <p>No financial periods available in these filings.</p>
      ) : (
        <div className="panel">
          {table ? (
            <Table periods={periods} open={open} showNote={showNote} />
          ) : (
            <>
              <div className="readout">
                <label className="period">
                  <small>{active === latest ? 'Latest figures' : 'Financial year'}</small>
                  <span>
                    FY {fy(active.year)} <ChevronDown size={17} />
                  </span>
                  <select
                    aria-label="Financial year"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                  >
                    {periods.map((p) => (
                      <option value={p.year} key={p.year}>
                        FY {fy(p.year)} {status(p)}
                      </option>
                    ))}
                  </select>
                  {status(active) && (
                    <b className={active.warning ? 'warn' : ''}>{status(active)}</b>
                  )}
                </label>
                <div className="stats" aria-live="polite" aria-atomic="true">
                  <div>
                    <small>Revenue</small>
                    <strong>{compact(active.revenue)}</strong>
                  </div>
                  <div>
                    <small>{(active.profit ?? 0) < 0 ? 'Loss' : 'Profit'}</small>
                    <strong className={(active.profit ?? 0) < 0 ? 'red' : ''}>
                      {compact(active.profit)}
                    </strong>
                  </div>
                  <div>
                    <small>Profit margin</small>
                    <strong>{marginText(active.margin)}</strong>
                  </div>
                </div>
                {active.rows.length ? (
                  <button className="link source" onClick={() => open(active.rows)}>
                    <FileText size={16} />
                    {active.issue?.comparison === 'scale'
                      ? 'Compare years'
                      : active.rows.length > 1
                        ? 'View filings'
                        : 'View filing'}
                    <ArrowUpRight size={14} />
                  </button>
                ) : (
                  active.issue && (
                    <button className="link source" onClick={() => showNote(active.issue!)}>
                      Why missing?
                    </button>
                  )
                )}
              </div>
              {active.issue && (
                <div className="explanation" role="status">
                  <strong>
                    {active.state === 'missing' ? 'Accounts unavailable' : active.issue.title}
                  </strong>
                  <span>
                    {active.state === 'missing'
                      ? 'No statement was supplied for this period. Revenue and profit are unknown, so the charts show a gap.'
                      : active.issue.text}
                  </span>
                  <button className="link" onClick={() => showNote(active.issue!)}>
                    Read data note <ArrowUpRight size={14} />
                  </button>
                </div>
              )}
              {periods.length > 9 && (
                <div className="row browse">
                  <button disabled={!start} onClick={() => setYear(periods[start - 1].year)}>
                    ← Earlier
                  </button>
                  <span>
                    {fy(visible[0].year)} to {fy(visible.at(-1)!.year)}
                  </span>
                  <button
                    disabled={end >= periods.length}
                    onClick={() => setYear(periods[end].year)}
                  >
                    Later →
                  </button>
                </div>
              )}
              <div className="plots">
                <Plot periods={visible} metric="revenue" selected={active.year} select={setYear} />
                <Plot periods={visible} metric="profit" selected={active.year} select={setYear} />
                <div className="axisTitle">
                  <span className="wide">Financial year</span>
                  <span className="narrow">Financial year ending in March (YY)</span>
                </div>
              </div>
              <div className="exact" aria-live="polite">
                FY {fy(active.year)} · Revenue{' '}
                {active.revenue === undefined ? 'unavailable' : money(active.revenue)} · Profit{' '}
                {active.profit === undefined ? 'unavailable' : money(active.profit)}{' '}
                {active.account?.revised ? ' · Revised' : ''}
              </div>
              {flags.length > 0 && (
                <div className="flags">
                  {flags.map((p) => (
                    <button
                      key={p.year}
                      onClick={() => showNote(p.issue!)}
                      className={p.warning ? 'warn' : ''}
                    >
                      {p.warning ? <TriangleAlert size={16} /> : <i />}FY {fy(p.year)} · {status(p)}
                    </button>
                  ))}
                  <a className="link" href="#notes">
                    See data notes <ArrowUpRight size={14} />
                  </a>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
