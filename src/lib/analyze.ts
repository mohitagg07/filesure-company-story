import { group, type Filing, type Note } from './normalize'
import { fy, money, short, proseMoney } from './format'

export type Period = {
  year: number
  account?: Filing
  rows: number[]
  revenue?: number
  profit?: number
  margin?: number
  state: 'missing' | 'disputed' | 'reported'
  warning?: string
  issue?: Note
}
function choose(year: number, versions: Filing[], blocked: Filing[], notes: Note[]): Period {
  const rows = [...versions, ...blocked].flatMap((f) => f.rows)
  if (!rows.length) return { year, rows, state: 'missing' }
  let account: Filing | undefined
  if (!blocked.length && versions.length === 1) account = versions[0]
  else if (!blocked.length && versions.length === 2) {
    const [first, last] = versions
    if (
      !first.invalidNote &&
      !first.revised &&
      last.revised &&
      first.date &&
      last.date &&
      first.date < last.date
    ) {
      account = last
      notes.push({
        kind: 'Resolved',
        comparison: 'revision',
        title: `Revised accounts · FY ${fy(year)}`,
        rows,
        text: `The report uses ${last.id} because it was filed later and explicitly marked as revised. The original statement, ${first.id}, remains available for comparison.`,
      })
    }
  }
  if (!account) {
    notes.push({
      kind: 'Verify',
      guidance: 'Check the filing identifiers and revision history before using these results.',
      title: `Unresolved accounts · FY ${fy(year)}`,
      rows,
      text: 'Conflicting IDs or versions prevent a reliable selection. Figures are withheld until the original accounts can be checked.',
    })
    return { year, rows, state: 'disputed', warning: 'Conflicting records' }
  }
  const { revenue, profit } = account
  const margin =
    revenue !== undefined && revenue > 0 && profit !== undefined
      ? (profit / revenue) * 100
      : undefined
  return {
    year,
    account,
    rows,
    revenue,
    profit,
    margin,
    state: 'reported',
    warning: account.flagged ? 'Check filing' : undefined,
  }
}

export function financials(clean: Filing[], conflicts: Filing[], notes: Note[]) {
  const accounts = (r: Filing) => r.form === 'Accounts' && r.year !== undefined
  const valid = group(clean.filter(accounts), (r) => r.year!)
  const blocked = group(conflicts.filter(accounts), (r) => r.year!)
  const returns = new Set(
    clean.filter((r) => r.form === 'Annual return' && r.year).map((r) => r.year!),
  )
  let years = [...new Set([...valid.keys(), ...blocked.keys(), ...returns])].sort((a, b) => a - b)
  if (!years.length) return []
  const first = years[0],
    span = years.at(-1)! - first + 1
  if (span <= 120) years = Array.from({ length: span }, (_, i) => first + i)
  else
    notes.push({
      kind: 'Verify',
      title: 'Unusually long reporting history',
      rows: [],
      text: 'The span exceeds 120 years. Only explicit financial years are listed. Check the dates before comparing periods.',
    })
  const periods = years.map((y) => choose(y, valid.get(y) ?? [], blocked.get(y) ?? [], notes))
  const missing = periods.filter((p) => p.state === 'missing').map((p) => p.year)
  const absent = years.filter((y) => !returns.has(y))
  const gap: Note = {
    kind: 'Unavailable',
    title: 'Missing accounts',
    rows: [],
    text: `No accounts supplied for FY ${missing.map(fy).join(', ')}. Left blank without estimating results or assuming zero.`,
  }
  if (missing.length) notes.push(gap)
  if (absent.length)
    notes.push({
      kind: 'Unavailable',
      title: 'Shareholder history is incomplete',
      rows: clean.filter((f) => f.form === 'Annual return').flatMap((f) => f.rows),
      text: `No annual return supplied for FY ${absent.map(fy).join(', ')}. Counts apply only to the returns shown. This does not establish non-compliance.`,
    })
  // Compare original filing intervals to their peers without inferring legal deadlines.
  const intervals = clean
    .filter((r) => accounts(r) && r.date && !r.revised)
    .map((r) => ({
      filing: r,
      days: (Date.parse(r.date!) - Date.UTC(r.year! + 1, 2, 31)) / 86400000,
    }))
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days)
  if (intervals.length >= 4) {
    const middle = Math.floor(intervals.length / 2)
    const median =
      (intervals[middle].days + intervals[Math.floor((intervals.length - 1) / 2)].days) / 2
    for (const { filing, days } of intervals)
      if (days > median + 60)
        notes.push({
          kind: 'Context',
          title: 'Longer filing interval · ' + filing.id,
          rows: filing.rows,
          text:
            'Filed ' +
            days +
            ' days after the assumed March close, compared with a typical ' +
            median +
            ' days here. This timing alone does not establish a missed legal deadline.',
        })
  }
  checkScale(periods, notes)
  // Reuse the same explanation in the chart, table and notes. Evidence may include
  // comparison rows, so link warnings only to the affected rows.
  const byRow = new Map<number, Note>()
  for (const note of notes) {
    if (note.kind === 'Verify') for (const row of note.affected ?? note.rows) byRow.set(row, note)
  }
  for (const p of periods) {
    if (p.state === 'missing') p.issue = gap
    else if (p.warning) p.issue = byRow.get(p.account?.rows[0] ?? p.rows[0])
  }
  return periods
}

// Two-sided outliers suggest a specific year. An isolated jump only implicates a pair.
function checkScale(periods: Period[], notes: Note[]) {
  const extremes = new Set<number>()
  for (let i = 1; i < periods.length - 1; i++) {
    const [a, b, c] = periods.slice(i - 1, i + 2)
    if (c.year - a.year !== 2) continue
    const outlier = (['revenue', 'profit'] as const).find((key) => {
      const x = a[key],
        y = b[key],
        z = c[key]
      if (!x || !y || !z || Math.sign(x) !== Math.sign(y) || Math.sign(z) !== Math.sign(y))
        return false
      return Math.min(x / y, z / y) >= 10 || Math.max(x / y, z / y) <= 0.1
    })
    if (!outlier) continue
    extremes.add(i)
    const label = outlier === 'revenue' ? 'Revenue' : 'Profit'
    const figures = [a, b, c].map((p) => proseMoney(p[outlier]!))
    b.warning = 'Check scale'
    notes.push({
      kind: 'Verify',
      comparison: 'scale',
      guidance:
        'A different unit could change the apparent trend. Check the figures and unit against the original statement.',
      title: `Unusual scale · FY ${fy(b.year)}`,
      affected: b.rows,
      rows: [...a.rows, ...b.rows, ...c.rows],
      text: `${label} was ${figures[1]}, compared with ${figures[0]} the year before and ${figures[2]} the year after. We kept the filed unit (${String(b.account!.raw.unit)}) and amounts.`,
    })
  }
  for (let i = 1; i < periods.length; i++) {
    const a = periods[i - 1],
      b = periods[i]
    if (extremes.has(i - 1) || extremes.has(i) || b.year !== a.year + 1) continue
    if (a.revenue && b.revenue && Math.max(a.revenue / b.revenue, b.revenue / a.revenue) >= 10) {
      a.warning ??= 'Check change'
      b.warning ??= 'Check change'
      notes.push({
        kind: 'Verify',
        comparison: 'scale',
        guidance: 'Compare both statements and confirm their units before interpreting the change.',
        title: `Sharp revenue change · ${fy(a.year)} to ${fy(b.year)}`,
        rows: [...a.rows, ...b.rows],
        text: 'Revenue differs by at least 10×. Either period could explain this. Both amounts remain as reported.',
      })
    }
  }
}

export function checkLoans(clean: Filing[], notes: Note[]) {
  const loans = clean.filter(
    (f) => ['Loan registered', 'Loan repaid'].includes(f.form) && f.party && f.amount !== undefined,
  )
  for (const records of group(loans, (r) =>
    JSON.stringify([r.party!.toLowerCase(), r.amount]),
  ).values()) {
    const registered = records.find((r) => r.form === 'Loan registered')
    const repaid = records.find((r) => r.form === 'Loan repaid')
    if (!registered || !repaid) continue
    const days =
      registered.date && repaid.date
        ? (Date.parse(registered.date) - Date.parse(repaid.date)) / 86400000
        : 0
    const early = records.length === 2 && days > 0
    notes.push({
      kind: 'Verify',
      guidance:
        'Matching amounts can belong to different loans. Check the loan references and effective dates before drawing conclusions about debt.',
      title: early ? 'Repayment filed before registration' : 'Loan relationship unclear',
      rows: records.flatMap((r) => r.rows),
      text: `${early ? 'The repayment was filed ' + days + ' days before the registration. ' : ''}${records.length} filings share ${short(registered.party!)} and ${money(registered.amount)}, but have no common loan reference. Shown separately without calculating a balance.`,
    })
  }
}
