import { fy, money, proseMoney, short } from './format'
import { str, type Filing, type Note } from './normalize'
import type { Report } from './report'

// These are labels for validated values. Never calculate the financial series here.
export function describe(f: Filing) {
  const count = f.count?.toLocaleString('en-IN') ?? 'Unavailable'
  const amount = f.amount === undefined ? 'Unavailable' : money(f.amount)
  const title = f.form === 'Accounts' && f.revised ? 'Revised accounts' : f.form
  const fields: [string, string][] = []
  let detail: string
  let context = ''
  switch (f.form) {
    case 'Incorporation':
      detail =
        f.amount === undefined
          ? 'Incorporation documents filed.'
          : `Initial capital of ${proseMoney(f.amount)} reported.`
      fields.push(
        ['Initial capital', amount],
        ['Directors named', f.directors?.join(', ') || 'Unavailable'],
      )
      context =
        'The directors listed here are those named at incorporation. Later filings may change the board.'
      break
    case 'Accounts': {
      const result = (f.profit ?? 0) < 0 ? 'Loss' : 'Profit'
      detail = `Revenue ${money(f.revenue)} · ${result} ${money(f.profit)}`
      const unit = str(f.raw.unit)
      function filed(n: unknown) {
        return typeof n === 'number' && Number.isFinite(n)
          ? String(n) + ' ' + (unit || '(unit missing)')
          : 'Unavailable'
      }
      fields.push(
        ['Declared unit', unit || 'Unavailable'],
        ['Revenue as filed', filed(f.raw.revenue)],
        ['Profit as filed', filed(f.raw.profit)],
        ['Revenue in INR', money(f.revenue)],
        [result + ' in INR', money(f.profit)],
      )
      context =
        'Figures relate to the reporting period. The filing date tells you when the statement was submitted.'
      break
    }
    case 'Annual return':
      detail =
        f.count === undefined
          ? 'Shareholder count unavailable.'
          : `${count} shareholder${f.count === 1 ? '' : 's'} reported.`
      fields.push(['Shareholders', count])
      context =
        'This count applies to this return only. Current ownership cannot be established from it.'
      break
    case 'Share allotment':
      detail = f.flagged
        ? 'Check the share count and proceeds before relying on this filing.'
        : f.amount && f.count
          ? `${proseMoney(f.amount)} raised through the issue of ${count} ${f.count === 1 ? 'share' : 'shares'}.`
          : 'Share allotment filed.'
      fields.push(
        ['Category', 'Equity financing'],
        ['Shares allotted', count],
        [f.flagged ? 'Amount reported' : 'Amount raised', amount],
      )
      context = 'Share proceeds are a source of capital. They are excluded from operating revenue.'
      break
    case 'Director joined':
    case 'Director left':
      detail = f.party
        ? `${short(f.party)} ${f.form === 'Director joined' ? 'joined' : 'left'} the board.`
        : 'Director name unavailable.'
      fields.push(
        ['Director', f.party || 'Unavailable'],
        ['Change', f.form === 'Director joined' ? 'Joined the board' : 'Left the board'],
      )
      context = 'The filing date alone cannot establish the effective date or who replaced whom.'
      break
    case 'Loan registered':
    case 'Loan repaid':
      detail = `${f.form === 'Loan registered' ? 'Registration' : 'Repayment'} reported · ${short(f.party || 'Lender unavailable')} · ${amount}`
      fields.push(['Lender', f.party || 'Unavailable'], ['Reported amount', amount])
      context =
        'This is a financing event. A single filing cannot establish the outstanding loan balance.'
      break
    default:
      detail = 'This filing type is unfamiliar. Review its original fields below.'
  }
  return { title: title + (f.year ? ' · FY ' + fy(f.year) : ''), detail, context, fields }
}

// Only explicit report decisions establish a relationship. Neighbouring years
// are evidence for a scale check, not necessarily suspect themselves.
export function evidence(report: Report, selected: number[]) {
  const keys = new Set(selected)
  const matches = report.notes.filter(
    (n) => (n.comparison || n.kind === 'Verify') && (n.affected ?? n.rows).some((i) => keys.has(i)),
  )
  const rows = new Set(selected)
  for (const n of matches) if (n.comparison) for (const i of n.rows) rows.add(i)
  return { notes: matches, rows: [...rows].sort((a, b) => a - b) }
}

export function comparisonRows(report: Report, note: Note) {
  const filings = note.rows.map((i) => report.sources[i]).filter((f): f is Filing => !!f)
  if (note.comparison === 'duplicate') return filings
  if (note.comparison === 'scale') {
    const included = new Set(note.rows)
    return report.periods.flatMap((p) =>
      p.account && included.has(p.account.rows[0]) ? [p.account] : [],
    )
  }
  // The revision decision already contains the ordered original and revision.
  return [...new Map(filings.map((f) => [f.id, f])).values()]
}
