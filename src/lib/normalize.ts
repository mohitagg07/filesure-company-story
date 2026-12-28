import Decimal from 'decimal.js-light'
import { fy, dateText } from './format'

export type Category = 'Verify' | 'Unavailable' | 'Resolved' | 'Context'
export type Note = {
  kind: Category
  title: string
  text: string
  rows: number[]
  affected?: number[]
  comparison?: 'revision' | 'duplicate' | 'scale'
  guidance?: string
}
export type Raw = Record<string, unknown>
export type Filing = {
  id: string
  form: string
  date?: string
  year?: number
  rows: number[]
  raw: Raw
  revenue?: number
  profit?: number
  revised: boolean
  invalidNote: boolean
  flagged: boolean
  amount?: number
  party?: string
  directors?: string[]
  count?: number
}
export const isObject = (x: unknown): x is Raw => !!x && typeof x === 'object' && !Array.isArray(x)
export const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
const scales = new Map([
  ['rupees', 1],
  ['lakhs', 100000],
  ['crores', 10000000],
])
export function inr(value: unknown, unit = 'rupees') {
  const scale = scales.get(unit)
  if (!scale || typeof value !== 'number' || !Number.isFinite(value)) return
  const n = new Decimal(value).times(scale)
  if (n.decimalPlaces() > 2 || n.abs().times(100).gt(Number.MAX_SAFE_INTEGER)) return
  return n.toNumber()
}
export function parseDate(value: unknown) {
  const iso = str(value).replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(iso)) return
  const d = new Date(iso + 'T00:00:00Z')
  if (Number.isFinite(+d) && d.toISOString().slice(0, 10) === iso) return iso
}
export function parseFY(value: unknown) {
  const s = str(value).replace('–', '-')
  const y = Number(s.slice(0, 4))
  if (y >= 1000 && y < 9999 && fy(y).replace('–', '-') === s) return y
}
const forms = [
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
]
export function normalize(value: unknown, index: number, notes: Note[]): Filing | undefined {
  const rows = [index]
  function note(kind: Category, title: string, text: string) {
    notes.push({ kind, title, text, rows })
  }
  if (!isObject(value) || !str(value.id) || !str(value.form)) {
    note(
      'Verify',
      `Incomplete record in row ${index + 1}`,
      'Missing filing ID or form. This row is available in the source only.',
    )
    return
  }
  const id = str(value.id),
    form = str(value.form),
    date = parseDate(value.filed),
    year = parseFY(value.financial_year)
  const f: Filing = {
    id,
    form,
    date,
    year,
    rows,
    raw: value,
    flagged: false,
    invalidNote: 'note' in value && typeof value.note !== 'string',
    revised: str(value.note).toLowerCase() === 'revised',
  }
  function warn(title: string, text: string) {
    f.flagged = true
    note('Verify', title, text)
  }
  if (f.invalidNote)
    warn(
      'Invalid filing note',
      'The note must be text. We kept the original row and did not use this note to identify a revision.',
    )
  if (!date)
    warn(
      'Invalid or missing filing date',
      'Shown separately from dated filings. This date cannot establish revision order.',
    )
  else if (date !== value.filed)
    note(
      'Resolved',
      'Date format standardised',
      `Read the submission date as ${dateText(date)}. The source string is preserved.`,
    )
  if (
    year === undefined &&
    (['Accounts', 'Annual return'].includes(form) || value.financial_year != null)
  )
    warn(
      'Reporting period unavailable',
      'Kept in filing history without assigning a financial year.',
    )
  if (date && year && date < `${year + 1}-03-31`)
    warn(
      `Filed before FY ${fy(year)} ended`,
      `Filed ${dateText(date)}, before the assumed 31 March ${year + 1} close. Check both dates. Figures remain as reported.`,
    )

  if (form === 'Accounts') {
    const unit = str(value.unit).toLowerCase()
    if (!scales.has(unit))
      warn(
        'Missing or unsupported unit',
        'Amounts cannot be converted to rupees. Both figures are withheld.',
      )
    else {
      f.revenue = inr(value.revenue, unit)
      f.profit = inr(value.profit, unit)
      if (f.revenue === undefined || f.profit === undefined)
        warn(
          'Incomplete financial figures',
          'Missing or invalid amounts are left blank. Any usable figure is retained.',
        )
      if (f.revenue !== undefined && f.revenue < 0)
        warn('Negative revenue', 'Retained as reported. Verify its sign and accounting basis.')
    }
  } else {
    if (!forms.includes(form))
      note(
        'Context',
        'Unclassified filing',
        'Preserved in the timeline without inferring its meaning.',
      )
    const key =
      form === 'Incorporation'
        ? 'capital_inr'
        : form === 'Share allotment'
          ? 'raised_inr'
          : form.startsWith('Loan ')
            ? 'amount_inr'
            : ''
    if (key) {
      f.amount = inr(value[key])
      if (f.amount === undefined || f.amount < 0) {
        f.amount = undefined
        warn('Missing or invalid amount', 'Event retained without an amount.')
      }
    }
    if (form === 'Annual return' || form === 'Share allotment') {
      const n = form === 'Annual return' ? value.shareholders : value.shares
      if (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) f.count = n
      else warn('Missing or invalid count', 'Event retained without a count.')
    }
    if (form === 'Share allotment' && f.count === 0 && f.amount !== undefined && f.amount > 0)
      warn(
        'Funds reported against zero shares',
        'The filing lists money raised but no shares issued. Check the share count and amount. Excluded from the fundraising story.',
      )
    if (form === 'Incorporation') {
      const names = value.directors
      f.directors = Array.isArray(names) ? names.map(str).filter(Boolean) : []
      if (!Array.isArray(names) || !f.directors.length || f.directors.length !== names.length)
        warn('Incomplete director list', 'Only supplied names are shown.')
    }
    if (form.startsWith('Loan ') || form.startsWith('Director ')) {
      f.party = str(form.startsWith('Loan ') ? value.lender : value.name)
      if (!f.party) warn('Name unavailable', 'Event retained without identifying the party.')
    }
  }
  return f
}

// Compare every field, replacing only successfully parsed values. Extra fields matter.
function signature(f: Filing) {
  const data: Raw = { ...f.raw, filed: f.date ?? f.raw.filed }
  if (f.form === 'Accounts' && f.revenue !== undefined && f.profit !== undefined)
    Object.assign(data, { unit: 'rupees', revenue: f.revenue, profit: f.profit })
  return JSON.stringify(
    Object.keys(data)
      .sort()
      .map((k) => [k, data[k]]),
  )
}
export function group<T, K>(items: T[], key: (t: T) => K) {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const k = key(item)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(item)
  }
  return groups
}
export function deduplicate(records: Filing[], notes: Note[]) {
  const clean: Filing[] = [],
    conflicts: Filing[] = []
  for (const [id, copies] of group(records, (r) => r.id)) {
    if (copies.length === 1) {
      clean.push(copies[0])
      continue
    }
    const rows = copies.flatMap((c) => c.rows)
    if (new Set(copies.map(signature)).size > 1) {
      // These rows remain inspectable, but cannot support a business claim.
      for (const copy of copies) copy.flagged = true
      conflicts.push(...copies)
      notes.push({
        kind: 'Verify',
        title: `Conflicting ID · ${id}`,
        text: 'Versions disagree. All copies are available for review and excluded from the timeline and calculations.',
        rows,
      })
    } else {
      clean.push({ ...copies[0], rows })
      notes.push({
        kind: 'Resolved',
        comparison: 'duplicate',
        title: `Duplicate filing · ${id}`,
        text: `${copies.length} entries match after normalisation. Counted once, with all originals retained.`,
        rows,
      })
    }
  }
  clean.sort((a, b) => (a.date ?? 'z').localeCompare(b.date ?? 'z') || a.id.localeCompare(b.id))
  return { clean, conflicts }
}
