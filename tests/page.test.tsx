// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { Page } from '../src/Page'
import { makeReport } from '../src/lib/report'
import source from '../public/filings.json'

let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  // jsdom has no layout engine. Real scrolling and viewport sizes are checked in Chrome.
  HTMLElement.prototype.scrollIntoView = vi.fn()
  HTMLDialogElement.prototype.showModal = vi.fn()
  HTMLDialogElement.prototype.close = vi.fn()
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => fn(0))
})
afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})
function mount(input: unknown = source) {
  const report = makeReport(input)
  act(() => root.render(<Page report={report} />))
}
function click(selector: string) {
  const element = document.querySelector<HTMLElement>(selector)
  expect(element, selector).toBeTruthy()
  act(() => element!.click())
}
it('has no dead destinations or inactive source buttons when empty', () => {
  mount({ ...source, filings: [] })
  expect(document.body.textContent).toContain('No filings available')
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))
    expect(document.getElementById(a.hash.slice(1)), a.hash).toBeTruthy()
  expect(document.body.textContent).not.toContain('Source filings')
  expect(document.querySelector('.menu')).toBeNull()
})
it('keeps the initial heading short and exposes the whole company name on request', () => {
  const name = 'W'.repeat(1500)
  mount({ ...source, company: name })
  const title = document.querySelector('h1')!
  expect(title.textContent!.length).toBeLessThan(80)
  click('button[aria-expanded="false"][aria-controls="company-name"]')
  expect(title.textContent).toBe(name)
  click('button[aria-expanded="true"][aria-controls="company-name"]')
  expect(title.textContent!.length).toBeLessThan(80)
})
it('opens and focuses the missing accounts explanation, even on a repeated click', () => {
  mount()
  for (let i = 0; i < 2; i++) {
    click('.flags > :first-child')
    expect(document.activeElement?.textContent).toContain('Missing accounts')
    const group = document.activeElement?.closest('details')
    expect(group?.open).toBe(true)
    group!.open = false
  }
})
it('keeps the original scale and explains both neighbours next to the selected data', () => {
  mount()
  click('.revenue [aria-label*="2023–24"]')
  const chart = document.getElementById('financials')!
  expect(chart.textContent).toContain('₹8,91,000')
  expect(chart.textContent).toMatch(/6.38\s+crore/)
  expect(chart.textContent).toMatch(/11.25\s+crore/)
  expect(chart.textContent).toContain('lakhs')
})
it('shows that missing accounts are different from a real zero', () => {
  mount()
  click('.profit [aria-label*="2020–21"]')
  expect(document.querySelector('.exact')?.textContent).toMatch(/unavailable/i)
  expect(document.querySelector('.exact')?.textContent).not.toContain('₹0')
})
it('preserves a genuine zero with undefined margin', () => {
  mount({ company: 'Zero', filings: [{ ...source.filings[1], profit: 0, revenue: 0 }] })
  expect(document.querySelector('.stats')?.textContent?.match(/₹0/g)).toHaveLength(2)
  expect(document.body.textContent).not.toMatch(/NaN|Infinity/)
})
it('does not present zero shares as successful fundraising anywhere in the timeline', () => {
  mount({ company: 'Review', filings: [{ ...source.filings[5], shares: 0 }] })
  expect(document.querySelector('.event')?.textContent).toMatch(/check|verify/i)
  expect(document.querySelector('.event')?.textContent).not.toContain('₹45,00,000 raised')
})
it('lets a reader open the explanation from the table', () => {
  mount()
  click('.switch button:last-child')
  click('tbody tr:nth-child(8) .reason')
  expect(document.activeElement?.textContent).toContain('Unusual scale')
})
it('limits the first render of a large filing history', () => {
  mount({
    company: 'Many',
    filings: Array.from({ length: 1500 }, (_, i) => ({ ...source.filings[10], id: String(i) })),
  })
  expect(document.querySelectorAll('.event')).toHaveLength(24)
  click('#timeline .outline')
  expect(document.querySelectorAll('.event')).toHaveLength(48)
})

it('finds original filings by displayed FY, raw FY and filing ID', () => {
  mount()
  click('header .outline')
  const input = document.querySelector<HTMLInputElement>('input[aria-label="Search filings"]')!
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  function search(query: string) {
    act(() => {
      setValue.call(input, query)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    return Array.from(document.querySelectorAll<HTMLElement>('dialog .result'), (row) => {
      const original = source.filings[Number(row.dataset.row)]
      expect(row.textContent).toContain(original.id)
      return original.id
    })
  }
  for (const query of ['2023-24', '2023–24', 'FY 2023–24', 'fy\u00a02023-24', 'S1239']) {
    expect.soft(search(query), query).toEqual(['S1239'])
  }
  for (const query of ['2021-22', '2021–22', 'FY 2021–22']) {
    expect.soft(search(query), query).toEqual(['S1166', 'S1171'])
  }
  expect(search('s1081')).toEqual(['S1081', 'S1081'])
  expect(search('S1171')).toEqual(['S1171'])
  expect(search('FY 2020–21')).toEqual([])
})

function pressButton(text: string, parent = 'body') {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>(parent + ' button')).find(
    (b) => b.textContent?.includes(text),
  )
  expect(button, text).toBeTruthy()
  act(() => button!.click())
}
const drawer = () => document.querySelector('dialog')!
function showJSON(index = 0) {
  const details = drawer().querySelectorAll<HTMLDetailsElement>('.raw')[index]
  expect(details.open).toBe(false)
  act(() => {
    details.querySelector('summary')!.click()
    details.dispatchEvent(new Event('toggle'))
  })
  expect(details.open).toBe(true)
  return JSON.parse(details.querySelector('pre')!.textContent!)
}

it('opens readable financing evidence from the story and reveals original JSON only on demand', () => {
  mount()
  pressButton('Funding', '.story')
  expect(drawer().textContent).toMatch(/45\s+lakh/)
  for (const label of [
    'Equity financing',
    '₹45,00,000',
    '15,000',
    'S1077',
    '15 Feb 2019',
    'operating revenue',
  ])
    expect(drawer().textContent).toContain(label)
  expect(drawer().querySelector('pre')).toBeNull()
  expect(drawer().querySelector('a[download]')?.getAttribute('href')).toBe('./filings.json')
  expect(showJSON()).toEqual(source.filings[5])
})
it('explains the intervening gap without treating the next result as consecutive', () => {
  mount()
  expect(document.querySelector('.story')?.textContent).toMatch(/2020–21 are missing/)
})
it.each(['S1166', 'S1171'])('links both versions when opening timeline item %s', (id) => {
  mount()
  pressButton(id, '#timeline')
  const table = drawer().querySelector('table')!
  expect(table.querySelector('.selected')?.textContent).toContain('S1171')
  for (const value of [
    'S1166',
    '4,02,90,000',
    '4,12,90,000',
    '29,80,000',
    '31,50,000',
    'lakhs',
    'Used in report',
  ])
    expect(table.textContent).toContain(value)
  expect(showJSON(0)).toEqual(source.filings[12])
  expect(showJSON(1)).toEqual(source.filings[13])
})
it('opens the same comparison from a filtered source and restores results on Back', () => {
  mount()
  click('header .outline')
  const input = drawer().querySelector('input')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'S1166')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  click('dialog .result')
  expect(drawer().querySelector('.selected')?.textContent).toContain('S1171')
  expect(document.activeElement?.textContent).toContain('Back to results')
  click('dialog .back')
  expect(drawer().querySelector('input')?.value).toBe('S1166')
  expect(drawer().querySelectorAll('.result')).toHaveLength(1)
  expect(document.activeElement?.textContent).toContain('S1166')
})
it('explains equivalent duplicates and keeps both source strings intact', () => {
  mount()
  pressButton('S1081', '#timeline')
  const comparison = drawer().querySelector('.comparison')!
  for (const s of ['29/10/2019', '2019-10-29', '29 Oct 2019', 'Counted once'])
    expect(comparison.textContent).toContain(s)
  expect(showJSON(0)).toEqual(source.filings[6])
  expect(showJSON(1)).toEqual(source.filings[7])
})
it('marks only the affected year and preserves all three amounts and units', () => {
  mount()
  pressButton('Compare financial years', '#notes')
  expect(drawer().querySelectorAll('tbody tr')).toHaveLength(3)
  expect(drawer().querySelectorAll('.unusual')).toHaveLength(1)
  expect(drawer().querySelector('.unusual')?.textContent).toMatch(/S1239.*lakhs.*8,91,000/)
  expect(drawer().querySelector('tbody')?.textContent).toContain('crores')
  expect(showJSON(1)).toEqual(source.filings[17])
})
it('does not flag a normal neighbour when opened separately', () => {
  mount()
  pressButton('S1204', '#timeline')
  expect(drawer().querySelector('.comparison')).toBeNull()
  expect(drawer().textContent).toContain('₹6,38,00,000')
})
it('does not invent a relation between narrative endpoints or a loan balance', () => {
  mount()
  pressButton('Revenue', '.story')
  expect(drawer().querySelector('.comparison')).toBeNull()
  expect(drawer().querySelectorAll('.sourceRecord')).toHaveLength(2)
  click('dialog .icon')
  pressButton('Inspect 2 records', '#notes')
  expect(drawer().querySelector('.comparison')).toBeNull()
  expect(drawer().textContent).toContain('204 days')
  expect(drawer().textContent).toContain('without calculating a balance')
})
it('handles cancel via the native dialog and returns focus to the opener', () => {
  mount()
  const opener = document.querySelector<HTMLButtonElement>('.meta')!
  act(() => {
    opener.focus()
    opener.click()
  })
  expect(drawer().textContent).toContain('Meera Joshi')
  act(() => {
    drawer().dispatchEvent(new Event('cancel'))
  })
  expect(drawer()).toBeNull()
  expect(document.activeElement).toBe(opener)
})
it.each([
  ['S1015', 'Shareholders'],
  ['S1130', 'Left the board'],
  ['S1131', 'Joined the board'],
  ['S1102', 'Sample Bank'],
  ['S1190', 'Repayment reported'],
])('presents filing %s with meaningful fields', (id, detail) => {
  mount()
  pressButton(id, '#timeline')
  expect(drawer().textContent).toContain(detail)
  expect(drawer().querySelector('dl')?.textContent).toContain(id)
})
it('shows a contradiction with both amounts and no fundraising claim', () => {
  mount({ company: 'A', filings: [{ ...source.filings[5], shares: 0 }] })
  click('.event')
  expect(drawer().textContent).toContain('zero shares')
  expect(drawer().textContent).not.toContain('₹45 lakh raised')
  expect(Array.from(drawer().querySelectorAll('dd'), (el) => el.textContent)).toEqual(
    expect.arrayContaining(['0', '₹45,00,000']),
  )
  expect(showJSON().shares).toBe(0)
})
it('keeps unknown and invalid raw rows accessible without inventing meaning', () => {
  mount({ company: 'A', filings: [null, { id: 'Q', form: 'New form', filed: '2020-03-02' }] })
  click('header .outline')
  click('dialog .result')
  expect(drawer().textContent).toContain('Incomplete record')
  expect(showJSON()).toBeNull()
  click('dialog .back')
  pressButton('New form', 'dialog')
  expect(drawer().textContent).toContain('unfamiliar')
})
it('keeps conflicting copies outside established comparisons', () => {
  const a = source.filings[1]
  mount({ filings: [a, { ...a, profit: 1 }] })
  click('header .outline')
  click('.result')
  expect(drawer().textContent).toContain('Conflicting ID')
  expect(drawer().querySelector('.comparison')).toBeNull()
})
it('batches source results and avoids rendering JSON when browsing many long records', () => {
  mount({
    filings: Array.from({ length: 2000 }, (_, i) => ({
      ...source.filings[10],
      id: String(i),
      name: 'Z'.repeat(900),
    })),
  })
  click('header .outline')
  expect(drawer().querySelectorAll('.result')).toHaveLength(20)
  expect(drawer().querySelector('pre')).toBeNull()
  pressButton('More records', 'dialog')
  expect(drawer().querySelectorAll('.result')).toHaveLength(40)
})

it('does not present conflicting allotments as a confirmed raise in source details', () => {
  const f = source.filings[5]
  mount({ filings: [f, { ...f, shares: 500 }] })
  click('header .outline')
  click('.result')
  expect(drawer().textContent).toContain('Conflicting ID')
  expect(drawer().textContent).not.toMatch(/raised through/)
  expect(showJSON()).toEqual(f)
})

it('shows declared numbers even when the unit cannot be converted', () => {
  mount({ filings: [{ ...source.filings[3], unit: 'millions' }] })
  click('.event')
  expect(drawer().textContent).toContain('unsupported unit')
  expect(drawer().textContent).toContain('96.4 millions')
  expect(drawer().textContent).not.toContain('₹96,40,000')
})

it('closes the menu on Escape and moves focus back to the menu button', () => {
  mount()
  click('.menu')
  const link = document.querySelector<HTMLElement>('nav a')!
  act(() => {
    link.focus()
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  expect(document.activeElement).toBe(document.querySelector('.menu'))
  expect(document.activeElement?.getAttribute('aria-expanded')).toBe('false')
})

it('opens a comparison directly even when both statements have extra copies', () => {
  const [original, revised] = source.filings.slice(12, 14)
  mount({ filings: [revised, original, original, revised] })
  pressButton('Compare statements', '#notes')
  const table = drawer().querySelector('table[aria-label="Original and revised accounts"]')!
  expect(table?.querySelectorAll('tbody tr')).toHaveLength(2)
  expect(table.querySelector('.selected')?.textContent).toContain(revised.id)
  expect(drawer().querySelectorAll('.raw')).toHaveLength(4)
})
