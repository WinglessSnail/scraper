'use client';

// Minimal UI to start/stop the web crawler and stream latest pages
// - Uses /api/webcrawls endpoints
// - Auto-scrolls to latest results while running

import { useEffect, useRef, useState } from 'react';

export default function CrawlerPanel() {
  const [seed, setSeed] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [running, setRunning] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const autoFollowRef = useRef<boolean>(true);

  async function start() {
    setRunning(true);
    setPages([]);
    setStatus(null);
    // Create a new web crawl job
    const resp = await fetch('/api/webcrawls', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        seeds: [seed],
      }),
    });
    const data = await resp.json();
    setJobId(data.jobId);
    poll(data.jobId);
  }

  async function poll(id: string) {
    const tick = async () => {
      // Fetch job status and latest parsed records for this job
      const r = await fetch(`/api/webcrawls/${id}`);
      const d = await r.json();
      setStatus(d.job.status + (d.job.pagesCrawled != null ? ` (${d.job.pagesCrawled})` : ''));
      setPages(d.pages || []);
      // after DOM updates, auto-follow if enabled
      requestAnimationFrame(() => {
        const el = listRef.current;
        if (!el) return;
        if (autoFollowRef.current) {
          el.scrollTop = el.scrollHeight;
        }
      });
      if (d.job.status === 'running') setTimeout(tick, 800);
      else setRunning(false);
    };
    tick();
  }

  async function stop() {
    if (!jobId) return;
    // Cooperative stop: mark job as 'stopped'; crawler checks status repeatedly
    await fetch(`/api/webcrawls/${jobId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'stop' }),
    });
  }

  return (
    <div className="grid md:grid-cols-3 gap-6 h-[40vh]">
      <section
        className="md:col-span-1 rounded-xl border h-full"
        style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)' }}
      >
        <div className="p-4 border-b" style={{ borderColor: 'var(--panel-border)' }}>
          <h1 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>
            Web Crawler
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Start a crawl and monitor progress.
          </p>
        </div>
        <div className="p-4 space-y-3">
          <label className="text-sm" style={{ color: 'var(--foreground)' }}>
            Seed URL
          </label>
          <input
            className="border px-3 py-2 rounded w-full outline-none focus:ring"
            style={{
              borderColor: 'var(--panel-border)',
              background: 'var(--panel)',
              color: 'var(--foreground)',
            }}
            value={seed}
            onChange={e => setSeed(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !running) start();
            }}
            placeholder="https://example.com"
          />
          <div className="flex gap-2">
            <button
              className="px-3 py-2 rounded font-medium inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:translate-y-px bg-[var(--foreground)] text-[var(--background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={start}
              disabled={running}
              aria-busy={running}
            >
              {running && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  />
                </svg>
              )}
              {running ? 'Running…' : 'Start'}
            </button>
            <button
              className="px-3 py-2 rounded font-medium border inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[color:oklch(0.95_0_0_/0.4)] active:translate-y-px text-[var(--foreground)] border-[var(--panel-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={stop}
              disabled={!running}
            >
              Stop
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
            <span
              className={`inline-flex h-2 w-2 rounded-full ${
                running ? 'bg-[var(--accent)] animate-pulse' : 'bg-[var(--panel-border)]'
              }`}
            />
            <span>{running ? 'Crawl in progress' : 'Idle'}</span>
          </div>
          <div className="text-sm" style={{ color: 'var(--muted)' }}>
            Job: {jobId || '-'}
          </div>
          <div className="text-sm" style={{ color: 'var(--muted)' }}>
            Status: {status || '-'}
          </div>
        </div>
      </section>

      <section
        className="md:col-span-2 rounded-xl border overflow-hidden h-full flex flex-col"
        style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)' }}
      >
        <div
          className="p-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--panel-border)' }}
        >
          <div className="font-semibold" style={{ color: 'var(--foreground)' }}>
            Pages ({pages.length})
          </div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Showing latest 50
          </div>
        </div>
        <div
          ref={listRef}
          className="flex-1 overflow-auto"
          onScroll={e => {
            const el = e.currentTarget;
            const distanceFromBottom = el.scrollHeight - el.clientHeight - el.scrollTop;
            autoFollowRef.current = distanceFromBottom < 32; // follow if within 32px of bottom
          }}
        >
          <div className="divide-y" style={{ borderColor: 'var(--panel-border)' }}>
            {pages.slice(-50).map((p, i) => (
              <div key={i} className="p-4">
                <div className="font-medium truncate" style={{ color: 'var(--foreground)' }}>
                  {p.title || p.url}
                </div>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  {new URL(p.url).host}
                </div>
              </div>
            ))}
            {pages.length === 0 && (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
                No pages yet. Start a crawl.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
