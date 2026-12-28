import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './style.css'
import { makeReport, readJSON, maxBytes } from './lib/report'
import { Page } from './Page'
async function load() {
  const response = await fetch('./filings.json')
  if (!response.ok) throw Error('Could not load the filings file.')
  if (Number(response.headers.get('content-length')) > maxBytes)
    throw Error('File exceeds 8 MiB. Supply a smaller extract.')
  return makeReport(readJSON(await response.text()))
}
const root = createRoot(document.getElementById('root')!)
root.render(
  <p className="message" role="status">
    Reading filings…
  </p>,
)
load()
  .then((report) => root.render(<Page report={report} />))
  .catch((error) =>
    root.render(
      <main className="message" role="alert">
        <h1>Report unavailable</h1>
        <p>{error.message}</p>
        <button className="outline" onClick={() => location.reload()}>
          Retry
        </button>
      </main>,
    ),
  )
