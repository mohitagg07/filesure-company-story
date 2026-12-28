import { describe, expect, it } from 'vitest'
import source from '../public/filings.json'
import { makeReport } from '../src/lib/report'
const run = (...filings: unknown[]) => makeReport({ company: 'Another company', filings })
const allotment = source.filings[5]
const first = source.filings[1]
describe('review of the source claims', () => {
  it('includes and cites one uncontested fundraising event without counting it as revenue', () => {
    const report = makeReport(source)
    const claim = report.story.find((s) => s.rows.includes(5))
    expect(claim?.text).toMatch(/45\s+lakh/)
    expect(claim?.text).toContain('15,000')
    expect(claim?.text).toContain('2019')
    expect(
      report.story
        .map((s) => s.text)
        .join(' ')
        .split(/\s+/).length,
    ).toBeLessThanOrEqual(60)
    const other = run({ ...allotment, shares: 22, raised_inr: 7500, filed: '2017-03-31' })
    expect(other.story[0].text).toContain('₹7,500')
    expect(other.periods).toHaveLength(0)
  })
  it('preserves positive proceeds against zero shares, warns and omits the fundraising claim', () => {
    const raw = { ...allotment, shares: 0 }
    const r = run(raw)
    expect(r.raw[0]).toEqual(raw)
    expect(r.events[0].flagged).toBe(true)
    expect(
      r.notes.some(
        (n) => n.kind === 'Verify' && n.title.includes('zero shares') && n.rows[0] === 0,
      ),
    ).toBe(true)
    expect(r.story).toEqual([])
  })
  it('does not imply a successful raise from incomplete or zero proceeds', () => {
    for (const overrides of [
      { raised_inr: 0 },
      { shares: null },
      { raised_inr: null },
      { filed: 'bad' },
    ]) {
      expect(run({ ...allotment, ...overrides }).story).toEqual([])
    }
  })
  it('flags unsupported note types without discarding valid amounts', () => {
    for (const note of [false, 2, null, { text: 'Revised' }, ['Revised']]) {
      const report = run({ ...first, note })
      expect(report.latest?.profit).toBe(-310000)
      expect(report.latest?.account?.revised).toBe(false)
      expect(report.notes.some((n) => n.kind === 'Verify' && n.title.includes('note'))).toBe(true)
      expect(report.raw).toEqual([{ ...first, note }])
    }
  })
  it('does not use malformed metadata to decide which filing was the original', () => {
    expect(
      run({ ...source.filings[12], note: ['Revised'] }, source.filings[13]).periods[0].state,
    ).toBe('disputed')
  })
  it('does not attribute loan or allotment amounts to the revenue narrative', () => {
    const report = run(first, source.filings[8], source.filings[14], allotment)
    expect(report.latest?.revenue).toBe(1840000)
    expect(report.story.every((s) => !s.rows.includes(1) && !s.rows.includes(2))).toBe(true)
  })
})
