## Web Crawler (axios + cheerio) for RAG collection

This branch replaces the previous simple crawler with a general-purpose web crawler. It fetches pages, extracts visible text, and writes raw HTML plus structured JSONL for downstream RAG pipelines.

### Features

- BFS crawl from one or more seeds
- Domain restriction (same-host-only)
- Raw HTML saved to `data/raw/<domain>/<hash>.html`
- Parsed records appended to `data/parsed/<domain>/<jobId>.jsonl`
- Job metadata persisted to `data/jobs/<jobId>.json`
- Start/Stop via API; UI to trigger and monitor

### Run the app

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and use the Web Crawler panel.

### UI

- Enter a seed URL and click Start.
- Status updates while crawling; the list shows the latest 50 pages for the current job.
- Click Stop to cancel; the worker cooperatively halts and stops logging/adding records immediately.

### API

- Create job
  - POST `/api/webcrawls`
  - Body:
    ```json
    { "seeds": ["https://example.com"], "maxPages": 50, "maxDepth": 2, "sameHostOnly": true }
    ```
  - Response: `{ "jobId": "..." }`
- Get job status + latest records
  - GET `/api/webcrawls/:id` → `{ job, pages }`
  - Reads from `data/parsed/<domain>/<jobId>.jsonl`
- Stop job
  - POST `/api/webcrawls/:id`
  - Body: `{ "action": "stop" }`

### Data layout

- `data/raw/<domain>/<hash>.html` – raw HTML per page
- `data/parsed/<domain>/<jobId>.jsonl` – one record per line: `{ id, url, title, text, timestamp, source, html_path }`
- `data/jobs/<jobId>.json` – job metadata and progress

### Environment

- `CRAWLER_UA` – optional custom User-Agent string

### Implementation overview

- `lib/webcrawler.ts`: BFS crawler using axios + cheerio, per-job JSONL, cooperative stop.
- `app/api/webcrawls/route.ts`: create + start job.
- `app/api/webcrawls/[id]/route.ts`: fetch job status and stop.
- `app/components/CrawlerPanel.tsx`: minimal UI to start/stop and stream latest pages.

### Notes

- The crawler is intentionally simple; it can be extended with per-host rate limits, retries/backoff, sitemaps, robots.txt, or RAG preprocessing later.
