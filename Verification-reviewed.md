# FileSure company story · Verification and change report

**27 December 2026 · Local review build**  
Baseline — `FileSure-final.zip`, the 41-test version with financial-year search. The prior archive and HTML have been kept separately. This delivery does not publish a site or repository.

## Decisions and changes

| Area | Before | Reviewed build | Benefit |
| --- | --- | --- | --- |
| Filing evidence | Users needed to interpret JSON keys. | Every supported form has a short business explanation and labelled fields. Raw JSON is collapsed until requested. | Owners can interpret a transaction. A CA or lawyer can trace the same fact to the original row. |
| Revised accounts | A single source could hide the second version. | Either S1166 or S1171 opens the same two statements, with dates, units, exact INR and the selection rationale. | The version used is explicit. |
| Duplicates | Two source dates required manual comparison. | Both S1081 date strings and their shared calendar date are visible. | Two rows contribute one result. |
| Scale | Readers had to assemble evidence from multiple filings. | Three periods appear together. Only the middle one is marked for verification. | The unit is retained and the possible impact is clear. |
| Overview | Supporting evidence was easy to overlook. | Full-width clickable sentences have arrows, visible focus and labels. The profitability sentence names the missing period. | A reader can distinguish observations from a continuous recovery. |
| Financials | Selected-year exceptions were easy to miss. | Status and a contextual action appear beside the selected year. Separate revenue and profit scales, an exact table and explicit missing periods remain. | Losses and gaps remain visible. Narrow tables place margin under the profit figure. |
| History and notes | Thin event descriptions and individual JSON blocks. | Submission dates accompany short summaries. Important warnings explain what to verify. | The reader sees filing chronology separately from the performance period. |
| Search and accessibility | Opening raw data exposed the implementation. | Browse original rows, open one, expand its JSON, return to the filtered result, or close with Escape. | Keyboard users keep their place. Large lists start with 20 results. |

## What was run

Verification used a Linux workspace with Node 24.24.0, npm 11.21.3, Vite 7.3.8 and Vitest 4.1.12. No dependency or lockfile change.

| Check | Observed result |
| --- | --- |
| Baseline | Verified the previous source tree against all 25 ZIP entries. All 41 tests in 3 files passed. |
| Install | Clean `npm ci --no-fund --no-audit`. The clean rebuild can use the local npm cache. No vulnerability audit was performed. |
| Type checks | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` using the project compiler passed with `strict` enabled. The local binary was invoked directly. |
| Tests | `npm test` passed 64 of 64 tests across 3 files. Both original logic test files remain unchanged. The UI file has 32 tests including 23 new cases. |
| Production | `npm run build` passed. Vite measured 280.15 kB JS (90.51 kB gzip) and 20.71 kB CSS (5.86 kB gzip), excluding local fonts and artwork. |
| Browser | Vite preview served a byte-matched copy of `dist` under a local QA folder. The same server also served a separate standalone file and temporary input variants. |
| HTML | `python3 scripts/standalone.py` embedded the compiled assets and original JSON. The HTML includes the exact source bytes twice, once for loading and once for downloading. |
| Financial parity | Compared independently bundled prior and reviewed report functions on the same original input. All nine periods match including revenue, profit, margin, selected filing, original indexes, status and warning. All 18 events and the categories, titles and affected rows of 11 notes match. Explanatory text and presentation metadata intentionally differ. |

### Failures caught during refinement

- The original search test looked for JSON in immediately rendered `pre` elements. With collapsed JSON it received an empty list. It now checks visible result IDs against their original row indexes for all eleven queries. Separate tests open the disclosure and compare parsed JSON to the original data.
- A conflicting share allotment could still describe a successful raise when viewed directly. Conflicting normalized copies are now flagged before presentation. The original inputs stay untouched. A test checks the warning and absence of the claim.
- An unsupported unit blocked conversion correctly but made the declared quantities too hard to read. The details now show the supplied numbers and unit while withholding unsupported INR values.
- Four rows comprising a statement, a revision and their copies opened a generic list. The explicit comparison now takes priority. The test checks two versions, the chosen revision and all four original rows.
- Some cropped browser screenshot requests timed out. Full viewport captures and accessibility-tree checks worked. npm produced environment and transitive-package warnings. These did not prevent installation, compilation or testing.

## Financial reconciliation

The original, prior ZIP, current source, production copy and embedded data match. `public/filings.json` contains 3,164 bytes, 19 rows and 18 distinct IDs.

SHA-256 `ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c`

The independent Python Decimal audit was rerun outside the app. A second comparison multiplied raw quantities by the declared unit scale and compared the resulting INR pairs and selected IDs to TypeScript. Every margin matched within 10⁻¹² percentage points and agreed at two displayed decimals. The intervening period had no account or amounts.

| FY | Used | Revenue in INR | Profit / loss in INR | Margin |
| --- | --- | ---: | ---: | ---: |
| 2016–17 | S1014 | 18,40,000 | −3,10,000 | −16.85% |
| 2017–18 | S1042 | 96,40,000 | 4,10,000 | 4.25% |
| 2018–19 | S1081 once | 2,14,70,000 | 18,20,000 | 8.48% |
| 2019–20 | S1129 | 1,98,30,000 | −22,60,000 | −11.40% |
| 2020–21 | No accounts supplied | — | — | — |
| 2021–22 | S1171 revised | 4,12,90,000 | 29,80,000 | 7.22% |
| 2022–23 | S1204 | 6,38,00,000 | 54,00,000 | 8.46% |
| 2023–24 | S1239 · verify | 8,91,000 | 77,000 | 8.64% |
| 2024–25 | S1266 | 11,24,60,000 | 1,02,30,000 | 9.10% |

S1171 increased reported revenue by ₹10,00,000 and decreased profit by ₹1,70,000 relative to S1166. S1239 declares lakhs. The calculation is 8.91 × 1,00,000 for revenue and 0.77 × 1,00,000 for profit. The neighbouring revenue figures are about 71.60 and 126.22 times this amount. The difference merits verification. Nothing in this extract proves a different unit.

S1077 is reported financing of ₹45 lakh through 15,000 shares. No share proceeds enter revenue. The repayment filing S1190 predates registration filing S1102 by 204 days. A shared lender and amount do not identify a loan. The report calculates no balance.

## Browser and edge-case evidence

- Measured responsive Chrome frames at 320, 360, 390, 430, 768, 1024, 1366, 1440 and 1920 CSS pixels. Each production overview had zero horizontal document overflow and zero broken internal section targets. The widest frames were scaled to fit the inspection window. Measured the exact table at 320, 360, 390 and 430 with zero internal overflow on this extract.
- Visually inspected the overview, charts, exact amounts, missing and flagged periods, event rows, notes and drawers. On narrow screens verified the 320 px funding details, 360 px revised accounts and 390 px neighbouring-year comparison. Opened the JSON with Enter and verified the original ₹45 lakh value as 4500000. Escape returned focus to Funding.
- Selected the flagged chart bar, opened a duplicate timeline entry, and followed the missing accounts and scale links. The corresponding note groups opened. Checked desktop and narrow interactions across the review builds. Rechecked the nine widths, three mobile drawers and standalone search on the final bundle.
- Standalone Chrome over local HTTP found S1239 for both `FY 2023–24` and `2023-24`. `S1166` matched one row and `FY 2021–22` matched two. Enter opened the comparison. The original showed 402.9 lakhs and 31.5 lakhs. Back preserved search and result focus. Escape returned focus to Source filings.
- Temporary fixtures included an empty extract, syntax error, a null row with incomplete accounts, 1,500 unbroken name characters, a zero-share contradiction, 10,000 loan rows and the 50,001-row limit. These loaded their expected report, empty or error states without page overflow. These QA variants are excluded from the project.
- Automated tests also cover reordered rows, malformed notes, competing versions, unsupported units, invalid and early dates, real zero, negative profit, long forms, keyboard focus, unknown forms, source batching and multiple copies of a revision. jsdom tests simulate native dialog lifecycle and scrolling. Chrome checks above covered real browser behaviour.

### Boundaries still worth checking

Windows, physical touch devices, Safari, Firefox, assistive technology, real-user comprehension within one minute, offline double-click behaviour and the operating system's download/save flow were not tested here. Verify these as available. No formal accessibility conformance claim. The original download bytes were checked through the actual assets and embedded payloads.

The 10× scale test is a warning heuristic. Late timing alone does not prove a legal breach. The app cannot establish cause, current ownership, the exact recovery year or debt outstanding. Parsing and processing run on the main thread within the documented size limits. Unusually deep or high-precision JSON and very wide numeric tables remain limitations. The original download is authoritative for exact source formatting.

## File inventory relative to the project root

| Status | Files | Reason |
| --- | --- | --- |
| Added | `src/lib/presentation.ts` | Shared descriptions, source relationships and comparison selection. |
| Added | `src/Sources.tsx`, `src/FilingDetails.tsx`, `src/sources.css` | Search, focus management, disclosure, evidence and responsive tables. |
| Updated | `src/lib/report.ts`, `src/lib/normalize.ts`, `src/lib/analyze.ts` | Keep normalized views of original rows, qualify conflicts, attach comparison metadata and explain gaps. |
| Updated | `src/Page.tsx`, `src/Financials.tsx`, `src/History.tsx`, `src/style.css` | Overview, chart status, timeline, issue actions, typography and layout. |
| Updated | `tests/page.test.tsx` | Retained UI checks and added regressions. |
| Updated | `.gitignore`, `scripts/standalone.py`, `README.md` | New preview filename, setup, rollback and interview guidance. |
| Replaced in this copy | `Verification-v2.md` → `Verification-reviewed.md` | Current evidence and change summary. The old version stays in the earlier archive. |
| Unchanged | Other files including original data, dependencies, finance tests, artwork and `ai-chats/.gitkeep` | Retain the verified baseline. |

## Interview and release checklist

A useful walkthrough starts with S1077, then opens S1166, S1081 and S1239. Explain how the same row indexes link plain-language summaries to evidence. The most valuable failure to show is the four-copy comparison or the conflicting allotment. Describe the initial behaviour, the test that exposed it and the condition that changed.

- [x] Preserve the old archive and the original data.
- [x] Check the updated source, local preview, tests and financial parity.
- [ ] Extract side by side in Windows and run the README checks. Compare a downloaded JSON file with the checksum above.
- [ ] Review authentic, unedited Markdown chat exports and share links. No transcripts were generated.
- [ ] After approval, inspect staged files and publish the source and static site. Verify both links signed out.
- [ ] Record the screen, face and voice demonstration within ten minutes. Include one design decision, a code walkthrough and a genuine AI mistake you personally verified.
- [ ] Submit all required materials by Monday, 28 December 2026 at 11:59 pm IST.
