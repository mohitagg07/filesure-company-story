import { useState } from 'react'
import { ChevronDown, FileJson, TriangleAlert } from 'lucide-react'
import { dateText, fy, money } from './lib/format'
import { isObject, str, type Filing, type Note } from './lib/normalize'
import type { Report } from './lib/report'
import { comparisonRows, describe, evidence } from './lib/presentation'

function printRow(raw: unknown) {
  try {
    return JSON.stringify(raw, null, 2)
  } catch {
    return 'This row is too deeply nested to display. Download the original file to inspect it.'
  }
}

function Raw({ row, raw }: { row: number; raw: unknown }) {
  const [visible, setVisible] = useState(false)
  return (
    <details className="raw" onToggle={(e) => setVisible(e.currentTarget.open)}>
      <summary>
        <FileJson size={16} />
        View original JSON · Row {row + 1}
        <ChevronDown size={16} />
      </summary>
      {visible && <pre>{printRow(raw)}</pre>}
    </details>
  )
}

function Fields({ items }: { items: [string, string][] }) {
  return (
    <dl className="fields">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function RecordInfo({ filing: f }: { filing: Filing }) {
  const { title, detail, fields, context } = describe(f)
  return (
    <>
      <h3>{title}</h3>
      <p className="lead">{detail}</p>
      <Fields
        items={[
          ['Filing ID', f.id],
          ['Filed on', dateText(f.date)],
          ['Filing type', f.form],
          [
            'Financial year',
            f.year
              ? 'FY ' + fy(f.year)
              : f.raw.financial_year == null
                ? 'Not specified'
                : 'Unavailable',
          ],
          ...fields,
        ]}
      />
      {context && <p className="context">{context}</p>}
    </>
  )
}

function Comparison({ report, note }: { report: Report; note: Note }) {
  const revision = note.comparison === 'revision',
    duplicate = note.comparison === 'duplicate'
  const entries = comparisonRows(report, note)
  const accounts = entries[0]?.form === 'Accounts'
  const headers = [
    duplicate ? 'Source row' : revision ? 'Statement' : 'Financial year',
    duplicate ? 'Date as filed' : 'Filed on',
    ...(accounts ? ['Unit', 'Revenue (INR)', 'Profit (INR)'] : ['Filing type']),
  ]
  const title = duplicate
    ? 'Equivalent copies'
    : revision
      ? 'Original and revised accounts'
      : 'Check financial scale'
  return (
    <div className="comparison">
      <div className="fileType">{title}</div>
      <h3>{note.title}</h3>
      <p className="context">{note.text}</p>
      <table aria-label={title}>
        <thead>
          <tr>
            {headers.map((label) => (
              <th scope="col" key={label}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.slice(0, 20).map((f) => {
            const i = f.rows[0]
            const selected = revision && f.revised
            const flagged =
              note.comparison === 'scale' && (!note.affected || note.affected.includes(i))
            const label = duplicate
              ? 'Row ' + (i + 1)
              : revision
                ? f.revised
                  ? 'Revised'
                  : 'Original'
                : 'FY ' + fy(f.year!)
            const values = [
              duplicate ? str(f.raw.filed) || 'Unavailable' : dateText(f.date),
              ...(accounts
                ? [str(f.raw.unit) || 'Unavailable', money(f.revenue), money(f.profit)]
                : [f.form]),
            ]
            return (
              <tr key={i} className={selected ? 'selected' : flagged ? 'unusual' : ''}>
                <th scope="row">
                  {label}
                  <small>{f.id}</small>
                  {selected && <b>Used in report</b>}
                  {flagged && <b>Verify</b>}
                </th>
                {values.map((v, j) => (
                  <td key={headers[j + 1]} data-field={headers[j + 1]}>
                    {v}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {entries.length > 20 && <p>Showing the first 20 copies. All rows are available below.</p>}
      {duplicate && (
        <p className="context">Normalized filing date · {dateText(entries[0]?.date)}</p>
      )}
      {note.guidance && <p className="guidance">{note.guidance}</p>}
    </div>
  )
}

export function FilingDetails({ report, selection }: { report: Report; selection: number[] }) {
  const { rows, notes } = evidence(report, selection)
  const [limit, setLimit] = useState(20)
  const compared = new Set(notes.filter((n) => n.comparison).flatMap((n) => n.rows))
  return (
    <div className="filingDetails">
      {notes.slice(0, limit).map((n, i) =>
        n.comparison ? (
          <Comparison key={i} report={report} note={n} />
        ) : (
          <div className="alert" key={i}>
            <strong>
              <TriangleAlert size={16} />
              {n.title}
            </strong>
            <p>{n.text}</p>
            {n.guidance && <p>{n.guidance}</p>}
          </div>
        ),
      )}
      {rows.slice(0, limit).map((i) => {
        const f = report.sources[i],
          raw = report.raw[i]
        const id = isObject(raw) ? str(raw.id) : ''
        return (
          <div key={i} className="sourceRecord">
            {!f ? (
              <>
                <h3>{id || 'Incomplete record'}</h3>
                <p>Row {i + 1} could not be included in the report.</p>
              </>
            ) : compared.has(i) ? (
              <details className="moreFields">
                <summary>
                  {f.id} · Filing details · Row {i + 1}
                  <ChevronDown size={16} />
                </summary>
                <RecordInfo filing={f} />
              </details>
            ) : (
              <RecordInfo filing={f} />
            )}
            <Raw row={i} raw={raw} />
          </div>
        )
      })}
      {Math.max(notes.length, rows.length) > limit && (
        <button className="outline" onClick={() => setLimit(limit + 20)}>
          Show more
        </button>
      )}
    </div>
  )
}
