'use client';

import { useState } from 'react';

export default function Page() {
  const [seed, setSeed] = useState('https://example.com');
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [running, setRunning] = useState(false);

  async function start() {
    setRunning(true);
    setPages([]);
    setStatus(null);
    const resp = await fetch('/api/crawls', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        seeds: [seed],
        maxPages: 25,
        maxDepth: 2,
        sameHostOnly: true,
        perHostDelayMs: 200,
      }),
    });
    const data = await resp.json();
    setJobId(data.jobId);
    poll(data.jobId);
  }

  async function poll(id: string) {
    const tick = async () => {
      const r = await fetch(`/api/crawls/${id}`);
      const d = await r.json();
      setStatus(d.job.status + ` (${d.job.pagesCrawled})`);
      setPages(d.pages);
      if (d.job.status === 'running') setTimeout(tick, 800);
      else setRunning(false);
    };
    tick();
  }

  async function stop() {
    if (!jobId) return;
    await fetch(`/api/crawls/${jobId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'stop' }),
    });
  }

  return (
    <main className="p-6 space-y-4 max-w-4xl mx-auto">
      <div className="text-2xl font-bold">JSON Crawler</div>
      <div className="flex gap-2">
        <input
          className="border px-2 py-1 flex-1"
          value={seed}
          onChange={e => setSeed(e.target.value)}
          placeholder="https://example.com"
        />
        <button className="bg-black text-white px-3 py-1" onClick={start} disabled={running}>
          Start
        </button>
        <button className="bg-gray-700 text-white px-3 py-1" onClick={stop} disabled={!running}>
          Stop
        </button>
      </div>
      <div className="text-sm text-gray-600">Job: {jobId || '-'}</div>
      <div className="text-sm">Status: {status || '-'}</div>
      <div className="grid gap-2">
        {pages.slice(0, 50).map((p, i) => (
          <div key={i} className="border p-2 rounded">
            <div className="font-medium truncate">{p.title || p.url}</div>
            <div className="text-xs text-gray-600">
              {p.status} • depth {p.depth} • {new URL(p.url).host}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
