import { describe, expect, it } from 'vitest'
import source from '../public/filings.json'
import { makeReport, readJSON, maxBytes } from '../src/lib/report'
import { inr, parseDate } from '../src/lib/normalize'

const row = {
  form: 'Accounts',
  filed: '2022-10-31',
  financial_year: '2021-22',
  id: 'a',
  unit: 'lakhs',
  profit: 2,
  revenue: 12,
}
const run = (...filings: unknown[]) => makeReport({ company: 'Example', filings })
const revision = { ...row, id: 'b', note: 'Revised', filed: '2022-11-02', profit: 1 }
const sample = makeReport(source)
describe('source data and independent reconciliation', () => {
  it('matches all eight Python Decimal results, including the gap', () => {
    expect(sample.periods.map((p) => [p.year, p.account?.id, p.revenue, p.profit])).toEqual([
      [2016, 'S1014', 1840000, -310000],
      [2017, 'S1042', 9640000, 410000],
      [2018, 'S1081', 21470000, 1820000],
      [2019, 'S1129', 19830000, -2260000],
      [2020, undefined, undefined, undefined],
      [2021, 'S1171', 41290000, 2980000],
      [2022, 'S1204', 63800000, 5400000],
      [2023, 'S1239', 891000, 77000],
      [2024, 'S1266', 112460000, 10230000],
    ])
    expect(sample.latest?.margin).toBeCloseTo(9.0966, 4)
  })
  it('keeps original rows and excludes financing from accounts', () => {
    const input = structuredClone(source)
    const r = makeReport(input)
    expect(input).toEqual(source)
    expect(r.raw).toHaveLength(19)
    expect(r.events).toHaveLength(18)
    expect(r.events.find((f) => f.id === 'S1077')).toMatchObject({
      amount: 4500000,
      year: undefined,
    })
    expect(r.events.filter((f) => f.date === '2020-12-02')).toHaveLength(2)
  })
  it('normalises date variations before merging and links both originals', () => {
    expect(sample.periods[2].rows).toEqual([6, 7])
    expect(sample.periods[2].account?.date).toBe('2019-10-29')
  })
  it('remains stable when shuffled', () => {
    const shuffled = makeReport({ ...source, filings: [...source.filings].reverse() })
    expect(shuffled.events.map((f) => f.id)).toEqual(sample.events.map((f) => f.id))
    expect(shuffled.periods.map((p) => [p.year, p.revenue, p.profit, p.warning])).toEqual(
      sample.periods.map((p) => [p.year, p.revenue, p.profit, p.warning]),
    )
    expect(shuffled.story.map((s) => s.text)).toEqual(sample.story.map((s) => s.text))
  })
  it('reproduces S1014 on March 30 and warns without changing amounts', () => {
    const r = run({ ...source.filings[1], filed: '2017-03-30' })
    expect(
      r.notes.some(
        (n) => n.kind === 'Verify' && n.title.includes('before FY 2016–17') && n.rows[0] === 0,
      ),
    ).toBe(true)
    expect(r.latest?.profit).toBe(-310000)
    expect(run({ ...row, filed: '2022-03-31' }).latest?.warning).toBeUndefined()
  })
  it('reports a long interval as context only', () => {
    expect(sample.notes.find((n) => n.title.includes('S1129'))).toMatchObject({
      kind: 'Context',
      text: expect.stringContaining('287 days'),
    })
  })
})
describe('resolution', () => {
  it('compares equivalent units exactly', () => {
    expect(
      run(row, { ...row, unit: 'rupees', profit: 200000, revenue: 1200000 }).events,
    ).toHaveLength(1)
    expect(inr(4.1, 'lakhs')).toBe(410000)
    expect(inr(6.38, 'crores')).toBe(63800000)
    expect(inr(0.29)).toBe(0.29)
    expect(inr(0.001)).toBeUndefined()
  })
  it('withholds conflicting duplicate IDs even if a revised row exists', () => {
    const result = run(row, { ...row, profit: 3 }, revision)
    expect(result.periods[0].state).toBe('disputed')
    expect(result.periods[0].rows).toHaveLength(3)
    expect(result.latest).toBeUndefined()
  })
  it('uses an explicit later revision and retains both rows', () => {
    expect(run(revision, row).latest).toMatchObject({ profit: 100000, rows: [1, 0] })
  })
  it('does not pick the latest competing or undated version', () => {
    for (const rows of [
      [row, revision, { ...revision, id: 'c' }],
      [row, { ...revision, note: '' }],
      [row, { ...revision, filed: 'bad' }],
      [row, { ...revision, filed: row.filed }],
    ]) {
      expect(run(...rows).periods[0].state).toBe('disputed')
    }
  })
  it('makes gaps explicit without interpolating', () => {
    expect(sample.periods[4]).toMatchObject({ state: 'missing', year: 2020, rows: [] })
    expect(sample.periods[4].revenue).toBeUndefined()
  })
  it('checks calendar dates without rolling them forward', () => {
    expect(parseDate('29/02/2020')).toBe('2020-02-29')
    expect(parseDate('2021-02-29')).toBeUndefined()
    expect(parseDate('01-12-2023')).toBeUndefined()
    const r = run({ ...row, filed: '2022-99-50' })
    expect(r.events[0].date).toBeUndefined()
    expect(r.latest?.revenue).toBe(1200000)
    expect(r.latest?.warning).toBeTruthy()
  })
  it('keeps negative profits and avoids division by zero', () => {
    const r = run({ ...row, revenue: 0, profit: -1 })
    expect(r.latest?.margin).toBeUndefined()
    expect(r.latest?.profit).toBe(-100000)
    expect(r.story[0].text).toContain('loss')
  })
  it('does not fill a missing value or silently replace an unsupported unit', () => {
    expect(run({ ...row, unit: 'USD' }).periods[0].revenue).toBeUndefined()
    expect(run({ ...row, unit: 'constructor' }).periods[0].profit).toBeUndefined()
    const r = run(null, {}, 55, { ...row, profit: null })
    expect(r.latest?.revenue).toBe(1200000)
    expect(r.latest?.profit).toBeUndefined()
    expect(r.raw).toHaveLength(4)
  })
  it('retains malformed FY records outside the financial series', () => {
    const r = run({ ...row, financial_year: '2021-23' })
    expect(r.periods).toEqual([])
    expect(r.events).toHaveLength(1)
  })
})
describe('review flags', () => {
  it('preserves suspicious lakhs and separates supporting evidence from affected rows', () => {
    expect(sample.periods.filter((p) => p.warning).map((p) => p.year)).toEqual([2023])
    expect(sample.periods[7].revenue).toBe(891000)
    expect(sample.notes.find((n) => n.affected)).toMatchObject({
      affected: [17],
      rows: [15, 17, 18],
    })
  })
  it('flags peaks, edge jumps and avoids comparing across gaps', () => {
    const high = { ...row, id: 'b', financial_year: '2022-23', filed: '2023-11-30', revenue: 400 }
    const end = { ...row, id: 'c', financial_year: '2023-24', filed: '2024-11-30' }
    expect(run(row, high, end).periods[1].warning).toBe('Check scale')
    expect(run(row, high).periods.every((p) => p.warning)).toBe(true)
    expect(run(row, { ...end, revenue: 500 }).periods.some((p) => p.warning)).toBe(false)
  })
  it('flags loan timing without assuming a match or balance', () => {
    expect(sample.notes.find((n) => n.title.includes('Repayment'))?.text).toContain('204 days')
    expect(sample).not.toHaveProperty('debt')
  })
  it('handles 10,000 similar loans in one group', () => {
    const records = Array.from({ length: 10000 }, (_, i) => ({
      ...source.filings[i % 2 === 0 ? 8 : 14],
      id: String(i),
    }))
    const r = run(...records)
    expect(r.events).toHaveLength(10000)
    expect(r.notes.filter((n) => n.kind === 'Verify').map((n) => n.rows.length)).toEqual([10000])
  })
})
describe('input boundaries', () => {
  it('handles an empty array', () => expect(run().events).toEqual([]))
  it('rejects broken JSON and invalid roots', () => {
    expect(() => readJSON('{')).toThrow(/invalid JSON/)
    for (const doc of [null, {}, [], { filings: 'oops' }]) expect(() => makeReport(doc)).toThrow()
  })
  it('bounds oversized data and huge ranges', () => {
    expect(() => readJSON(' '.repeat(maxBytes + 1))).toThrow(/8 MiB/)
    expect(() => makeReport({ filings: Array(50001) })).toThrow(/50,000/)
    expect(run(row, { ...row, id: 'z', financial_year: '9000-01' }).periods).toHaveLength(2)
  })
  it('preserves long text, missing names and new event types', () => {
    const long = 'a'.repeat(10000)
    const r = makeReport({ filings: [{ ...row, form: long }] })
    expect(r.name).toBe('Company report')
    expect(r.events[0].form).toBe(long)
  })
})

it('does not let a damaged latest statement replace a valid field with a guessed value', () => {
  const r = run(row, { ...revision, profit: null })
  expect(r.latest?.account?.id).toBe('b')
  expect(r.latest?.profit).toBeUndefined()
  expect(r.latest?.revenue).toBe(1200000)
  expect(r.latest?.warning).toBeTruthy()
})
it('produces a new narrative for a different company and periods', () => {
  const r = run({ ...row, profit: 0 })
  expect(r.story[0].text).toContain('break-even')
  expect(r.story[0].rows).toEqual([0])
  expect(r.name).toBe('Example')
})
