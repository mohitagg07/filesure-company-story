const indian = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const money = (n?: number) =>
  n == null ? '—' : `${n < 0 ? '−' : ''}₹${indian.format(Math.abs(n))}`
export function compact(n?: number) {
  if (n == null) return '—'
  const a = Math.abs(n)
  if (a >= 1e7) return money(n / 1e7) + ' Cr'
  if (a >= 1e5) return money(n / 1e5) + ' L'
  return money(n)
}
export const fy = (y: number) => `${y}–${String(y + 1).slice(-2)}`
const dates = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
export const dateText = (s?: string) => (s ? dates.format(new Date(s)) : 'Date unavailable')
export const marginText = (n?: number) => (n == null ? '—' : n.toFixed(2) + '%')
export const short = (s: string) => (s.length > 110 ? s.slice(0, 108) + '…' : s)

// Spell out the unit in prose. Keep symbols and compact units in chart readouts.
export const proseMoney = (n: number) => compact(n).replace(' Cr', ' crore').replace(' L', ' lakh')
