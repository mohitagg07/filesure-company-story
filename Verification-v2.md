# FileSure company story · second review

27 December 2026 · Local verification of version 2.0.0

**Decision.** Ready for candidate review. Public submission is pending. Keep the original version available for comparison. A first-time user's comprehension within 60 seconds still needs a timed trial.

## Final source search patch

The section below records the final check. Sections 1–7 preserve the original V2 review and its earlier counts.

The earlier drawer compared literal text. Chrome returned 1, 0, 0, 2 and 0 records respectively for `2023-24`, `2023–24`, `FY 2023–24`, `2021-22` and `2021–22`. After the fix Chrome returned 1, 1, 1, 2 and 2. A prefixed search for FY 2021–22 revealed S1166 and S1171 together. Lowercase s1081 still returned both originals. S1171 matched just that filing. FY 2020–21 correctly returned no rows.

The Sources component in src/History.tsx reuses parseFY for each row and for the query after removing an optional leading FY. It preserves the existing case-insensitive text search and original source labels. A new component regression in tests/page.test.tsx failed before this change and passed afterwards.

The final run passed all 41 tests across three files, strict TypeScript including unused locals and parameters, and the production build. The new JS bundle is 271.15 kB (87.70 kB gzip). The standalone HTML was checked in desktop Chrome over local HTTP. This patch did not repeat the earlier viewport matrix. The data, financial calculations, layout and dependencies are unchanged.

## 1. Product and assignment review

| Reader or requirement | Evidence and judgement |
| --- | --- |
| Owner looking for a one-minute story | The overview shows the incorporation filing, initial capital and two initial directors. Three sentences cover the revenue endpoints, share issue, loss and later reported profit. The rendered sample grew from 32 to 42 words. At 360px financials begin at y = 431px and the latest figures are visible in the 870px test frame. This supports a quick scan. It cannot prove comprehension. |
| Investor looking at changes | Two aligned charts separate crore-scale revenue from lakh-scale profit. A single axis would compress the losses. The FY selector changes both, with exact values, a margin and a source. Endpoint growth does not imply smooth annual growth. Growth rates across the disputed scale would invite a misleading conclusion. |
| CA checking statements | The rupee table, negative signs, hatching, stated zero, revised marker and linked raw rows support reconciliation. FY 2020–21 is absent from accounts. The company may have earned a profit or loss then. The later profit establishes only what was reported in 2021–22. |
| Lawyer checking events | The timeline groups the 18 distinct events by filing year and labels account periods separately. The corporate filter isolates incorporation, allotment, two director filings and two loan filings. Filing order supplies no proof of legal effect, board succession, repayment status or compliance. |
| First-time visitor on a phone | The header provides the source drawer and a compact menu. The sticky header, visible focus treatment and exact-value table complement small chart targets. Story sentences link to evidence, though that interaction is less obvious without hover. A visible View filing control remains available. |
| Transparency and wrong inputs | The real sample produces 2 review notes, 2 unavailable items, 4 automatic resolutions and 3 context notes. A syntax failure offers Retry. A valid empty extract explains what is missing. Invalid individual rows are still inspectable. |
| Professional presentation | Retained the existing purple accent, restrained illustration, Inter, aligned numeric columns and simple dividers. The table now fits the sample at 320px and the selected warning explains what to check. Adding more overview cards or an automated debt estimate would distract from the filings. |
| Submission requirements | The source, standalone review copy, tests and instructions are ready. A public repository, live signed-out check, chat links and Markdown exports, and video remain outstanding. No public change was made. |

**Suggested 60-second check, still pending.** Give a new reader the page without instructions. Ask them to name the latest revenue and profit, one financing event, the missing year and the year to verify. Then ask them to find the underlying statement. Record time, errors and whether they confuse a gap with zero. Try the same task on a real phone.

## 2. Seven investigations and changes

Before changing application behaviour, I inspected the original source, reran its 25 tests and exercised the supplied HTML with temporary copies of the data. The source ZIP, uploaded preview and original JSON stayed separate. Altered values below are test cases only.

### 1. Missing accounts navigation — reproduced

In V1, selecting the FY 2020–21 explanation went to `#notes`. `Financials.tsx` knew the section, while `History.tsx / DataNotes` opened only the verification group. At 430px, the needed Unavailable information group stayed closed. The reader had to search for the answer.

V2 attaches the actual note to the period in `analyze.ts`. `Page` passes a fresh request to `DataNotes`, which renders the target even beyond the first batch, opens its group, focuses the article and scrolls below the sticky header. A DOM regression closes and reopens the same group twice. In Chrome, both the 320px table control and 360px keyboard action exposed Missing accounts.

### 2. Empty navigation — reproduced

`Page` in the original `main.tsx` rendered the header controls regardless of the conditional report body. At 360px with `filings: []` there were three dangling fragments, a source control with nothing to inspect and repeated empty messages. V2 `Page.tsx` hides these controls and leaves one explanation. The automated test checks every remaining fragment and the absence of menu and source controls. Chrome measured zero broken fragments.

### 3. Extremely long company name — reproduced

An unbroken 1,500-character name made of capital W characters wrapped in `style.css`. V1 `Page` still put the entire string in the heading. At 360px it measured 4,438px high, pushing financials to y = 4,749px, despite zero horizontal overflow.

`CompanyName` previews up to 56 Unicode code points and uses a button with aria-expanded and aria-controls. The initial heading now measures 194px and financials begin at y = 606px. Keyboard expansion restored all 4,438px and collapse returned to 194px. A DOM test checks the exact full name and both states. The limit is a display decision. Full expansion can still require extensive scrolling and code points may split a combined character.

### 4. Positive proceeds with zero shares — reproduced on a modified record

Changing only `S1077.shares` from 15,000 to 0 while keeping `raised_inr = 4500000` made V1 display “0 shares · ₹45,00,000 raised”. `normalize` checked each nonnegative field independently and `History.describe` asserted success. This could mislead a reader into believing the transaction was supported.

V2 checks the pair, keeps both original fields, flags the row, qualifies the timeline description and excludes it from `narrate`. Chrome showed three verification items instead of two and no fundraising sentence for that copy. Model and DOM tests cover raw preservation, the warning and absence of the claim. The supplied real sample is internally consistent on these two fields.

### 5. Fundraising in the opening story — confirmed omission, editorial judgement

V1 `report.ts / narrate` took only periods. The timeline had S1077, but the opening focused entirely on financial results. V2 also accepts normalized filings. It picks at most one dated, unflagged allotment with a positive share count and proceeds. The 15 February 2019 filing reports ₹45 lakh through 15,000 shares. Its sentence opened original row 6 in Chrome. The tests check different amounts, dates, missing values, evidence indexes and financing exclusion. There is no claim about valuation, use of funds, total funding or resulting sales.

### 6. Unexpected filing notes — silent handling confirmed, crash claim unsupported

An object in S1014.note produced no warning in V1. `str` converted the non-string to an empty string. With `S1166.note = ["Revised"]` the original logic could treat S1166 as an unquestioned original and choose S1171. The raw field was still present, but its ambiguity was lost.

V2 `normalize` warns on a supplied non-string note. `analyze.choose` withholds the contested pair where the original cannot be established. Valid amounts in a single record survive. Regressions cover false, a number, null, an object, an array and the competing statement. The amended S1166 variant showed Invalid filing note in Chrome. The real S1166 has no note and S1171 explicitly says “Revised”.

### 7. Uncertainty — partially reproduced

V1 retained S1239, showed a scale label and used a hatched gap and dashes. A real zero already displayed as ₹0. The issue was that selecting FY 2023–24 left the reason elsewhere, and dashes alone needed interpretation. `checkScale` now identifies the triggering metric, both neighbours and the filed unit. `Financials` presents the reason immediately and both views open the matching note. Evidence rows are kept separate from affected rows. FY 2020–21 explicitly says the amounts are unknown. The zero fixture showed ₹0 twice and a dash for undefined margin. Tests cover both states and table navigation.

**Additional finding.** At 320px the original table had 6px of internal horizontal overflow even though the page itself fit. At 355px and below the margin now appears beneath profit or loss. The sample table measured 0px internal overflow at 320px after the change.

## 3. Independent reconciliation

The original JSON has 19 rows, 18 distinct IDs, ten raw account rows and eight selected statements across nine FYs. I reran the earlier Python Decimal audit on the original, bundled the actual TypeScript `makeReport` for Node and compared its output with both the audit output and a separate direct conversion from raw rows 2, 4, 7, 10, 14, 16, 18 and 19. All eight IDs, years, revenue figures and profits matched exactly. All margins agreed to two decimals and within 0.000000000001 percentage points before display rounding. The gap matched too.

| Financial year | Selected record | Revenue in INR | Profit or loss in INR | Margin |
| --- | --- | ---: | ---: | ---: |
| 2016–17 | S1014 | 18,40,000 | −3,10,000 | −16.85% |
| 2017–18 | S1042 | 96,40,000 | 4,10,000 | 4.25% |
| 2018–19 | S1081 once | 2,14,70,000 | 18,20,000 | 8.48% |
| 2019–20 | S1129 | 1,98,30,000 | −22,60,000 | −11.40% |
| 2020–21 | No statement supplied | — | — | — |
| 2021–22 | S1171 revised | 4,12,90,000 | 29,80,000 | 7.22% |
| 2022–23 | S1204 | 6,38,00,000 | 54,00,000 | 8.46% |
| 2023–24 | S1239, verify unit | 8,91,000 | 77,000 | 8.64% |
| 2024–25 | S1266 | 11,24,60,000 | 1,02,30,000 | 9.10% |

- **Date and duplicate.** S1081 rows 7 and 8 use 29/10/2019 and 2019-10-29. Normalization makes them equal on the same ID and all other values. Count once. Chrome search returned both raw records.
- **Period and submission.** S1129 was filed on 12 January 2021 for FY 2019–20, 287 days after the assumed close. This cannot establish a missed statutory deadline. S1190 and S1130/S1131 also show why the supplied array order is unreliable.
- **Negative interval.** In a temporary copy, S1014 changed from 28 October 2017 to 30 March 2017. The old Python script printed −1 days without a warning. The TypeScript report raised “Filed before FY 2016–17 ended” and kept the amounts. This protection was already present in the first web version.
- **Revision.** S1166 on 27 October 2022 reported 402.9 and 31.5 lakhs. S1171 on 15 December 2022 explicitly revised these to 412.9 and 29.8 lakhs. Revenue increased by ₹10,00,000 and profit decreased by ₹1,70,000 between versions. Both remain inspectable.
- **Scale.** S1204 reports 6.38 crores × 1,00,00,000 = ₹6,38,00,000. S1239 reports 8.91 and 0.77 lakhs × 1,00,000 = ₹8,91,000 and ₹77,000. S1266 reports 1,124.6 and 102.3 lakhs. Its margin is 1,02,30,000 ÷ 11,24,60,000 × 100 = 9.09657%. Adjacent revenues are 71.60× and 126.22× the S1239 amount. A unit mistake is possible. Only the underlying statement can settle it.
- **Corporate events.** S1001 shows ₹1,00,000 capital and two directors. S1077 gives ₹45,00,000 ÷ 15,000 = ₹300 per share as a simple ratio. S1130 and S1131 show Arvind Rao leaving and Farah Khan joining in filings dated 2 December 2020. Neither order nor direct replacement is established.
- **Loan ambiguity.** S1190 was filed 30 June 2019, 204 days before S1102 on 20 January 2020. Both mention Sample Bank and ₹1,20,00,000. Their shared amount and lender cannot establish a common loan. Check the loan references and effective dates separately.
- **Ownership gaps.** S1015, S1043 and S1205 report 2, 2 and 5 shareholders respectively. The six other FYs lack annual returns here. Unknown counts stay unknown.

Original JSON SHA-256 is `ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c`. The source, V1 and V2 builds or embedded copies were checked against the original bytes. The browser drawer pretty-prints parsed fields. The download preserves the file.

## 4. Engineering assessment

- The report is calculated once outside React. `main.tsx` now handles fetching and mounting. `Page.tsx` can be mounted with a report directly for interaction tests. Child components own local view state. This avoids network mocking for most tests.
- Strict TypeScript and runtime checks serve different purposes. Unknown input is checked field by field. The first strict build of the new formatter found four possible undefined arguments. Typed filters now narrow usable values. No type-check setting was relaxed. Some non-null assertions rely on nearby guards, including the selected scale metric and note handlers.
- The existing runtime dependencies each have a role. The sole added development dependency is jsdom for DOM tests. The existing CSS, control patterns and two plots were retained. No additional chart framework or service was needed. No company names, filing IDs or fixed financial outcomes are used as production corrections.
- ID and FY maps replace repeated searches. Loan groups are inspected with a bounded number of scans per group, avoiding the earlier Python audit’s pairwise loop. Sorting filings and intervals generally dominates at O(n log n) for bounded rows. Memory is O(n). Labels are cached within an open source drawer. Searching is linear in label text. Timeline, source and note batches initially show 24, 20 and 15 items per category respectively. The chart shows up to nine periods.
- A shared note object supplies both the financial explanation and the focused article. A selected period can show one primary issue inline. Data notes retains the full set. A small repeated search across the fixed set of note categories is acceptable for this scope.
- Input dates, amount scaling, annual selection, heuristics and presentation formatting have separate functions. A future unit belongs in the conversion map and a test. A change to which revision wins belongs in `choose`. New copy belongs in `narrate`. There is no need for a global state store.

## 5. Executed checks

| Check | Observed result |
| --- | --- |
| V1 baseline | 25 of 25 passed. They did not cover the entire interaction flow. |
| Failing regressions before fixes | 4 of 6 new data tests failed against the earlier data logic. 7 of 9 component tests failed before the UI fixes. These were separate runs. |
| Fresh installation | Node 24.24.0, npm 11.21.3. `npm ci --no-audit --no-fund` installed 90 packages in an empty dependency directory. npm warned about the environment proxy, deprecated transitive whatwg-encoding and esbuild install-script approval coverage. No dependency vulnerability audit was run. |
| Type checking | Strict compilation and additional unused-local and unused-parameter checks passed after the narrowing fix. |
| Automated suite | Vitest 4.1.12 passed 40 of 40 across three files. The 25 original tests remained byte-identical. Six new model and nine new component tests passed. jsdom mocks scrollIntoView and cannot verify geometry. |
| Production build | Vite 7.3.8 passed. JS 271.05 kB, 87.64 kB gzip. CSS 15.74 kB, 4.75 kB gzip. Fonts and data are additional. A clean rebuild matched the browser-tested production files byte for byte. |
| Preview | Served the production files through Vite preview inside a temporary local QA harness. Opened the standalone HTML via local HTTP too. Recreated the standalone with the included helper and compared bytes. No public service was created. |
| Input probes | Tested broken syntax, invalid roots, empty arrays, partial rows, invalid dates, malformed notes, mixed and unsupported units, duplicates, conflicting versions, losses, zeros, reversed order, scale changes and loan ambiguity. Tests cover 10,000 similar loans, oversized bytes, 50,001 rows and extreme FY spans. Browser fixtures included 10,000 loans and a rejected 50,001-row input. |

### Browser and visual evidence

Desktop Chrome in a remote environment. The local test page used fixed-width, 870px-high embedded browsing contexts, scaling the outer preview for wide layouts. Widths below are CSS pixels. The harness measured document scrollWidth minus clientWidth, missing fragment targets and financial section offsets. These are layout checks, not device emulation.

| Width | 320 | 360 | 390 | 430 | 768 | 1024 | 1366 | 1440 | 1920 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Main page overflow | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Missing fragment targets | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Financial section top | 453 | 431 | 431 | 408 | 300 | 360 | 342 | 344 | 344 |

- Inspected the overview at all nine widths. Tested representative controls across widths. The entire interaction set was not repeated at each width.
- Chrome checks included Enter on the missing year, the link to its note, the 320px table, the 390px scale explanation and highlighted target, S1077 evidence, S1081 source search, Escape with focus returning to Source filings, long-name expansion and collapse, timeline reversal and corporate-only filtering. The filter returned six sample events. The error fixture showed Report unavailable and Retry. Successful recovery from a live network outage was not simulated.
- Contrast calculations for selected CSS foregrounds on white were approximately 15.77 to 1 for primary text, 5.97 for muted text, 6.99 for purple and 6.25 for the darker loss colour. These spot checks do not establish full accessibility conformance.

## 6. Remaining limitations

- There is no timed comprehension result, physical phone test, native touch test, screen reader run, Safari or Firefox check, or public signed-out deployment check. The HTML was tested over local HTTP. Direct file opening across operating systems remains unverified.
- The 10× rule is a prompt to investigate. It can miss a sustained error and can flag genuine changes. The April–March convention, interval threshold and first available allotment are explicit product choices. Information about legal deadlines, effective event dates, current debt, ownership and the cause of financial changes is absent.
- Extreme field sizes, Unicode combining characters, unusual number precision and deeply nested objects need additional safeguards for untrusted production ingestion. Browser JSON parsing can round literals and lose duplicate keys. Only top-level key order is canonicalized when comparing duplicate filings. Input limits and batching do not guarantee smooth performance at the 50,000-row cap. Very large numbers can require local table scrolling.
- Small chart targets and the story’s unobtrusive source links deserve real-phone feedback. A selector, exact table and global source drawer give alternative paths. Separate axes must be read by their own units.

## 7. Release and submission checklist

- [x] Preserve V1 separately. Keep original data unchanged. Verify calculations, tests, production assets, responsive layout and source access.
- [x] Include a lockfile, .gitignore, README, tests and an empty ai-chats placeholder.
- [ ] Review the V2 HTML and try the timed reading task. Check the small-screen experience on a real phone.
- [ ] Extract the source, open the project directory in VS Code, run the README commands and explain one data path without assistance.
- [ ] Export every authentic assignment conversation, including separate AI reviews, as unedited Markdown in ai-chats. Open each file and verify the complete user messages. Collect the required share links. Check for private material before making anything public. No transcript has been generated for this package.
- [ ] Inspect staged files. Create and push a public GitHub repository after approval. Verify that source, lockfile, JSON, README, tests and authentic exports are present.
- [ ] Connect the repository to a Render Static Site. Use `npm ci && npm run build` and publish `dist`. Check the correct root directory and installed build dependencies.
- [ ] Open the live report and repository signed out. Check reload, source inspection, JSON download, the two uncertain years and mobile layout. Test the submission links independently.
- [ ] Record a video of at most 10 minutes with screen, face and voice. Demonstrate the page, defend one design choice, walk through code and show a genuine AI error and how it was caught. The collapsed missing-year explanation is a reproducible example.
- [ ] Submit live URL, public repository, all chat links and exports, and video through the Send your work tab by Monday, 28 December 2026 at 11:59 pm IST.
