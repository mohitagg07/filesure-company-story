import { isObject, normalize, deduplicate, str, type Note, type Filing } from './normalize'
import { checkLoans, financials, type Period } from './analyze'
import { proseMoney, fy } from './format'

export const maxBytes = 8 * 1024 * 1024
export function readJSON(text: string) {
  if (new TextEncoder().encode(text).length > maxBytes)
    throw Error('File exceeds 8 MiB. Supply a smaller extract.')
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw Error('The filings file contains invalid JSON. Check its syntax.')
  }
}
export function makeReport(doc: unknown) {
  if (!isObject(doc) || !Array.isArray(doc.filings))
    throw Error('Expected a company object with a filings array.')
  const raw: unknown[] = doc.filings
  if (raw.length > 50000) throw Error('More than 50,000 filings. Supply a smaller extract.')
  const notes: Note[] = []
  const name = str(doc.company)
  if (!name)
    notes.push({
      kind: 'Unavailable',
      title: 'Company name missing',
      rows: [],
      text: 'A generic heading is used until a name is supplied.',
    })
  // Keep a per-row view for inspecting earlier versions and equivalent copies.
  const sources = raw.map((r, i) => normalize(r, i, notes))
  const records = sources.filter((r): r is Filing => !!r)
  const { clean, conflicts } = deduplicate(records, notes)
  const periods = financials(clean, conflicts, notes)
  checkLoans(clean, notes)
  const initial = clean.find((f) => f.form === 'Incorporation')
  const dated = clean.filter((f) => f.date)
  if (dated.some((r, i) => i > 0 && r.rows[0] < dated[i - 1].rows[0]))
    notes.push({
      kind: 'Resolved',
      title: 'Filings sorted by date',
      text: 'Source order differs from submission order. The timeline uses calendar dates and groups same-day filings without implying a sequence.',
      rows: [],
    })
  if (periods.length)
    notes.push({
      kind: 'Context',
      title: 'Reporting years and amounts',
      rows: [],
      text: 'FY refers to the reporting period ending 31 March. The first period may be shorter. One lakh (L) is ₹1,00,000 and one crore (Cr) is ₹1,00,00,000. We convert declared units before comparison. Margin is profit divided by positive revenue. Negative profit is a loss.',
    })
  if (clean.length)
    notes.push({
      kind: 'Context',
      title: 'What a filing can establish',
      rows: [],
      text: 'Filing dates may differ from effective dates. Allotments and loans are separate from revenue. Same-day director changes do not prove a replacement. The extract alone cannot establish current ownership or compliance.',
    })
  return {
    name: name || 'Company report',
    notice: str(doc.note),
    raw,
    sources,
    events: clean,
    periods,
    notes,
    initial,
    latest: periods.findLast(
      (p) => p.account && (p.revenue !== undefined || p.profit !== undefined),
    ),
    story: narrate(periods, clean),
    firstDate: dated[0]?.date,
    lastDate: dated.at(-1)?.date,
  }
}
export type Report = ReturnType<typeof makeReport>

function narrate(years: Period[], filings: Filing[]) {
  const usable = years.filter(
    (p): p is Period & { revenue: number } => p.revenue !== undefined && !p.warning,
  )
  const a = usable[0],
    b = usable.at(-1)
  const claims: { label: string; text: string; rows: number[] }[] = []
  if (a && b && a !== b) {
    claims.push({
      label: 'Trend',
      text: `Revenue ${a.revenue < b.revenue ? 'rose' : a.revenue > b.revenue ? 'fell' : 'was unchanged'} from ${proseMoney(a.revenue)} in FY ${fy(a.year)} to ${proseMoney(b.revenue)} in FY ${fy(b.year)}.`,
      rows: [...a.rows, ...b.rows],
    })
  }
  const results = years.filter(
    (p): p is Period & { profit: number } => p.profit !== undefined && !p.warning,
  )
  const last = results.at(-1)
  if (last) {
    const loss = results.findLast((p) => p.profit < 0)
    const next = loss && results.find((p) => p.year > loss.year)
    if (loss && next && next.profit > 0) {
      const missing = years.filter(
        (p) => p.year > loss.year && p.year < next.year && p.state === 'missing',
      )
      const gap =
        missing.length === 1
          ? ` Accounts for FY ${fy(missing[0].year)} are missing.`
          : missing.length
            ? ` Accounts are missing for ${missing.length} intervening years.`
            : ''
      claims.push({
        label: 'Profitability',
        text: `After a ${proseMoney(-loss.profit)} loss in FY ${fy(loss.year)}, the company reported a ${proseMoney(next.profit)} profit in FY ${fy(next.year)}.${gap}`,
        rows: [...loss.rows, ...next.rows],
      })
    } else
      claims.push({
        label: 'Profitability',
        text: `FY ${fy(last.year)} ended ${last.profit === 0 ? 'at break-even' : 'with a ' + proseMoney(Math.abs(last.profit)) + (last.profit < 0 ? ' loss' : ' profit')}.`,
        rows: last.rows,
      })
  }
  if (!claims.length && a)
    claims.push({
      label: 'Revenue',
      text: `Reported revenue was ${proseMoney(a.revenue)} in FY ${fy(a.year)}.`,
      rows: a.rows,
    })
  // One supported milestone, never a total of separate fundraising rounds.
  const allotment = filings.find(
    (f) => f.form === 'Share allotment' && !f.flagged && f.date && f.count && f.amount,
  )
  if (allotment?.date && allotment.count && allotment.amount) {
    claims.splice(1, 0, {
      label: 'Funding',
      text: `A ${allotment.date.slice(0, 4)} filing reports ${proseMoney(allotment.amount)} raised through ${allotment.count.toLocaleString('en-IN')} ${allotment.count === 1 ? 'share' : 'shares'}.`,
      rows: allotment.rows,
    })
  }
  return claims.map((c) => ({
    ...c,
    text: c.text.replace(/₹([0-9.,]+) (crore|lakh)\b/g, '₹$1 $2').replaceAll('FY ', 'FY '),
  }))
}
