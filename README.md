# A company’s story

A one-page report for the FileSure take-home. The supplied company and all figures are fictional. The opening story, charts, table and timeline share one report derived from the original filings. See [Verification-reviewed.md](Verification-reviewed.md) for the audit, regression evidence and release checklist.

## Run the project

Use Node.js 24 and npm. Extract the archive and open the `filesure` directory containing `package.json`. Run each command in that directory.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install exactly the dependencies in the lockfile into a clean local directory. |
| `npm run dev` | Start Vite with automatic updates. Open the printed local URL. Use Ctrl+C to stop. |
| `npm test` | Run the Vitest suite once, including the React interaction tests. |
| `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` | Check types and unused declarations in source and tests without generating files. |
| `npm run build` | Type-check and produce the deployable static files in `dist/`. |
| `npm run preview` | Serve the last production build locally. Rebuild after editing. |

The app fetches `./filings.json`. Serve the project through Vite. Opening the source `index.html` from disk bypasses the build. The separate `FileSure-reviewed.html` review copy embeds the data and assets. To recreate it after a build, optionally use `python scripts/standalone.py` with Python 3. This helper expects the current single JS and CSS bundles. Python is unnecessary for running or deploying the application.

## Safely update an existing project on Windows

Keep the previous working directory and ZIP intact. This is a full source snapshot. Avoid merging the extracted folders in place, which can leave stale files and overwrite local changes.

1. Save work in VS Code. In each terminal running Vite press **Ctrl+C**. Keep that folder available as your rollback copy.
2. Download `FileSure-reviewed.zip`. In File Explorer choose **Extract All** and use a new location such as `C:\Projects\FileSure-reviewed`. If the destination already contains work, choose another empty folder.
3. In VS Code choose **File → New Window → File → Open Folder**. Select `C:\Projects\FileSure-reviewed\filesure`, the folder containing `package.json`, `src`, `public` and `tests`.
4. Choose **Terminal → New Terminal**. In PowerShell run the commands below. Confirm the path is the new folder and both path checks return `True`.

```powershell
Get-Location
Test-Path .\package.json
Test-Path .\public\filings.json
Get-FileHash .\public\filings.json -Algorithm SHA256
node --version
npm --version
```

The expected SHA-256 is `ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c`. Capitalisation does not matter. If it differs, check the directory and extract a fresh copy before editing. The JSON has 3,164 bytes. No need to format or resave it.

5. In that **new directory** run the commands one at a time. Stop at the first error. The expected test summary is **3 files and 64 passing tests**. A successful TypeScript check is usually silent.

```powershell
npm ci
npm test
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run dev
```

Open the **Local** URL printed by Vite. Ports can change. If PowerShell blocks npm.ps1, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx`. This avoids changing the Windows execution policy. If npm cannot find a package manifest, check the folder first.

6. Check the interactions below. Press **Ctrl+C** to stop the development server. Then verify the optimized build with these commands.

```powershell
npm run build
npm run preview
```

Open the new **Local** URL, refresh once and repeat the checks. Stop with **Ctrl+C**. This serves the production files on your computer. Nothing is published.

7. If you made local edits, use VS Code's **Select for Compare** on the old file and **Compare with Selected** on the new file before transferring an edit. Preserve any authentic Markdown chat exports separately and copy them into `ai-chats` when ready. Leave `node_modules`, `dist` and any `.git` directory in their original locations. For rollback, stop Vite and reopen the old folder.

## Explore the report

- Start with Funding. S1077 shows ₹45 lakh and 15,000 shares, with a separate equity financing explanation. Expand View original JSON only if you want to inspect the source row. The download always contains the complete, original extract.
- Try searching for S1166. Open the result to see both versions. Expand either filing to see the declared quantities. Back to results keeps your search and keyboard position. S1081 has two source dates and one reported result. S1239 shows its neighbouring years and a verification prompt.
- Select a story sentence to inspect its evidence. The top Source filings button searches the whole extract by ID, form, date or FY and offers the original JSON. You can paste a displayed FY such as `FY 2023–24` or search for `2023-24`. Both find the same account.
- Select a bar or choose a financial year to see the figures for both charts. Table shows exact INR. A dash denotes unavailable or undefined data. ₹0 is an actual reported zero.
- Try FY 2020–21 for missing accounts, FY 2021–22 for both versions and FY 2023–24 for a scale check. Follow each explanation into Data notes. Close the source drawer with Escape.
- Use Corporate events only in the timeline to isolate financing and board changes. The timeline groups by submission year. Charts group by the period covered.

## Code map

| File | Responsibility |
| --- | --- |
| `public/filings.json` | Unchanged example data. The build copies it to the published site. |
| `src/main.tsx` | Fetch data once, check response and size, render loading, success or retry. |
| `src/lib/report.ts` | `readJSON` handles syntax. `makeReport` coordinates validation and analysis. `narrate` links each sentence to original row indexes. |
| `src/lib/normalize.ts` | `parseDate`, `parseFY`, `inr` and `normalize` check unknown values. `deduplicate` groups by ID and compares normalized signatures. |
| `src/lib/analyze.ts` | `financials` and `choose` select accounts and calculate margins. `checkScale` and `checkLoans` produce review notes. |
| `src/lib/format.ts` | Indian digit grouping, currency, dates, year and percentage labels. |
| `src/Page.tsx` | Overview, name disclosure, section navigation, selected note and source drawer focus. |
| `src/Financials.tsx` | Separate chart scales, financial year selection, exact numbers and the table. |
| `src/History.tsx` | Timeline, grouped notes and targeted navigation. |
| `src/lib/presentation.ts` | `describe` formats the same facts for the timeline and drawer. `evidence` matches selected row indexes to analysis decisions. `comparisonRows` chooses which versions to display. |
| `src/Sources.tsx` | Native modal dialog, search, result batches, Back and keyboard focus. |
| `src/FilingDetails.tsx` | Structured fields, comparison tables, messages and on-demand source JSON. |
| `src/sources.css` | Drawer layout, comparison rows and narrow-screen labels. |
| `src/style.css` | CSS variables, tabular numerals, layout, focus states and narrow-screen rules. |
| `tests/report.test.ts` | Original financial and validation tests, including independent expected values. |
| `tests/review.test.ts` | Evidence, contradictory share information, malformed notes and revision selection. |
| `tests/page.test.tsx` | React DOM regression tests in jsdom. Browser layout needs a separate check. |

React manages local interactions. Strict TypeScript checks the shape of internal data. Runtime checks are still necessary because JSON can contain anything. Vite bundles the page and Vitest runs its tests. Local Inter fonts, Lucide icons and plain CSS avoid external resources. SVG bars sit in native buttons. Revenue and profit use separate scales so losses remain visible. No backend, database, credentials or external AI service is required.

## Walk one filing through the code

Take the original FY 2021–22 statement. The browser fetches the extract once. The thirteenth row has zero-based index 12. `normalize` validates its date and multiplies 402.9 lakhs by 1,00,000 to give ₹4,02,90,000. The next statement for the period is explicitly revised and later. `choose` retains both indexes, selects S1171 at ₹4,12,90,000 and emits a revision note. The chart and table read the selected period. The timeline keeps the two submission dates.

Open S1166 through the timeline or search. `Page` supplies that row index to `Sources`. The drawer finds the revision decision and presents both statements. Opening the JSON disclosure formats the parsed row on demand. The original download retains exact source bytes. A common reporting year or equal loan amount alone never creates a version link.

For a live change to a label, start in `describe`. For a new financial unit, update the conversion map in `normalize.ts` and test its INR result. A change to version selection belongs in `choose`, with an ambiguous-case test. Keep these decisions out of the components.

## Input and reporting rules

Replace `public/filings.json` with a compatible company extract and reload. Rebuild for static hosting. The tests that check this assignment intentionally use its original fixture. Restore that file before rerunning those tests.

- The root object has `company`, an optional textual `note` and an array `filings`. A row needs a string `id` and `form`. Preserve every original row even if a field fails. Missing IDs or forms are available only in sources and notes. Unknown forms remain visible. Empty arrays have an empty state. Invalid root structure or syntax leads to a retry screen.
- `filed` accepts real calendar dates in YYYY-MM-DD or DD/MM/YYYY. `financial_year` uses consecutive years such as 2023-24, and may be null for non-period events. Assume an April–March FY, including a potentially short first period. Flag submissions before 31 March of the ending year. Invalid dates remain undated. Invalid FY labels cannot supply figures. Intervals more than 60 days above the median of at least four nonnegative original intervals provide context only.
- Accounts contain numeric `revenue` and `profit` with `unit` of rupees, lakhs or crores. Multiply by 1, 100,000 or 10,000,000 using decimal.js-light before conversion to a JS number. Reject amounts below paisa precision or outside safe integer paise. Unsupported units withhold both amounts. Preserve losses. Compute margin only for positive revenue and supplied profit.
- Capital, proceeds and loan amounts ending in `_inr` are already rupees. Equity and loans are separate from operating results. The opening story may use one dated, unflagged allotment with positive proceeds and share count. A zero count with positive proceeds triggers review. Director changes and shareholder counts apply to those filings only.
- Normalize dates and complete monetary pairs before comparing copies of an ID. Compare all other fields, including extra fields. Collapse equivalent copies with all original row indexes. Quarantine conflicts. Choose a single uncontested account or a strictly later, explicitly revised statement paired with one clear original. Only the trimmed, case-insensitive word “Revised” qualifies. Non-text filing notes trigger a warning. Never fill revised fields from an earlier statement.
- Build coverage from stated account and annual-return FYs. Keep intervening gaps. Over 120 years, show only stated FYs with a warning. Use unflagged observations for narrative comparisons. A loss followed by a positive observation does not identify the exact recovery date.
- Flag a same-sign, nonzero revenue or profit at least 10 times above or below both immediate neighbours. Remaining adjacent revenue changes of at least 10 times flag both years. Do not bridge missing years or change original amounts. Genuine business changes can trigger this rule. It can miss sustained shifts, zeros, sign changes and smaller errors.
- Group loan records by trimmed, case-insensitive lender and exact INR amount. Matching values alone cannot prove a link. Do not infer an outstanding balance.
- Grouping and scans are generally linear for bounded records. Sorting gives typical O(n log n) time and O(n) storage. The interface pages charts in groups of nine and batches timeline, notes and sources. Search scans the selected source labels. The table and year selector list the whole series.
- Limit input to 8 MiB and 50,000 rows. Without a usable Content-Length the response is buffered before checking bytes. Processing is synchronous. Very long, deeply nested or high-precision inputs still have limits. JSON.parse may already have rounded a numeric literal or dropped duplicate object keys. Download the original file for exact source bytes.

## Planned deployment

Once reviewed, put the contents of this directory at the repository root. Keep `package-lock.json`, public assets, tests and authentic exports. Check `.gitignore` and the actual staged files for private data. The proposed Render Static Site settings are build command `npm ci && npm run build` and publish directory `dist`. Use Node 24 with build-time dev dependencies installed. The build needs no secrets. The relative asset paths in `vite.config.ts` keep assets and JSON beside the entry page.

All published data and any public repository contents will be accessible to others. Use only the fictional extract. Check the live URL and repository signed out. See the checklist in [Verification-reviewed.md](Verification-reviewed.md) before submission. `ai-chats/` contains only a placeholder for authentic unedited Markdown exports.
