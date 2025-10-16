'use client';

// UI for embedding processing and search functionality
// - Uses /api/embeddings and /api/search endpoints
// - Shows processing status and search results

import { useEffect, useState } from 'react';

export default function EmbeddingPanel() {
  const [jobId, setJobId] = useState('');
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  async function processEmbeddings() {
    if (!jobId.trim()) return;

    setProcessing(true);
    setStatus(null);

    try {
      const resp = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jobId: jobId.trim() }),
      });

      const data = await resp.json();

      if (data.success) {
        setStatus({
          success: true,
          result: data.result,
        });
      } else {
        setStatus({
          success: false,
          error: data.error,
        });
      }
    } catch (error) {
      setStatus({
        success: false,
        error: 'Failed to process embeddings',
      });
    } finally {
      setProcessing(false);
    }
  }

  async function checkStatus() {
    if (!jobId.trim()) return;

    try {
      const resp = await fetch(`/api/embeddings?jobId=${encodeURIComponent(jobId.trim())}`);
      const data = await resp.json();

      if (data.success) {
        setStatus({
          success: true,
          result: data.result,
        });

        // Update processing state based on status
        if (data.result.embeddingStatus === 'in_progress') {
          setProcessing(true);
        } else {
          setProcessing(false);
        }
      }
    } catch (error) {
      console.error('Failed to check status:', error);
    }
  }

  async function cancelJob() {
    if (!jobId.trim()) return;

    setCancelling(true);
    try {
      const resp = await fetch(`/api/embeddings/${jobId.trim()}/cancel`, {
        method: 'POST',
      });

      const data = await resp.json();

      if (data.success) {
        setProcessing(false);
        // Refresh status to show cancellation
        setTimeout(() => checkStatus(), 1000);
      } else {
        console.error('Failed to cancel job:', data.error);
      }
    } catch (error) {
      console.error('Cancel error:', error);
    } finally {
      setCancelling(false);
    }
  }

  async function search() {
    if (!searchQuery.trim()) return;

    setSearching(true);
    setSearchResults([]);

    try {
      const resp = await fetch('/api/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          filters: jobId.trim() ? { job_id: jobId.trim() } : {},
          limit: 10,
        }),
      });

      const data = await resp.json();

      if (data.success) {
        setSearchResults(data.results || []);
      } else {
        console.error('Search failed:', data.error);
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (jobId.trim()) {
      checkStatus();

      // Auto-refresh status every 3 seconds if processing
      const interval = setInterval(() => {
        if (processing) {
          checkStatus();
        }
      }, 3000);

      return () => clearInterval(interval);
    }
  }, [jobId, processing]);

  return (
    <div className="grid md:grid-cols-2 gap-6 h-[50vh]">
      {/* Processing Panel */}
      <section
        className="rounded-xl border h-full"
        style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)' }}
      >
        <div className="p-4 border-b" style={{ borderColor: 'var(--panel-border)' }}>
          <h1 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>
            Embeddings
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Process crawled data into embeddings.
          </p>
        </div>
        <div className="p-4 space-y-3">
          <label className="text-sm" style={{ color: 'var(--foreground)' }}>
            Job ID
          </label>
          <input
            className="border px-3 py-2 rounded w-full outline-none focus:ring"
            style={{
              borderColor: 'var(--panel-border)',
              background: 'var(--panel)',
              color: 'var(--foreground)',
            }}
            value={jobId}
            onChange={e => setJobId(e.target.value)}
            placeholder="bd999e05-36de-495b-a54d-96dbc035490a"
          />

          <div className="flex gap-2">
            <button
              className="px-3 py-2 rounded font-medium inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:translate-y-px bg-[var(--foreground)] text-[var(--background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={processEmbeddings}
              disabled={processing}
              aria-busy={processing}
            >
              {processing && (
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
              {processing ? 'Processing…' : 'Process'}
            </button>

            {processing && (
              <button
                className="px-3 py-2 rounded font-medium border inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-50 active:translate-y-px text-red-600 border-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                onClick={cancelJob}
                disabled={cancelling}
                aria-busy={cancelling}
              >
                {cancelling && (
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
                {cancelling ? 'Cancelling…' : 'Cancel'}
              </button>
            )}

            <button
              className="px-3 py-2 rounded font-medium border inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[color:oklch(0.95_0_0_/0.4)] active:translate-y-px text-[var(--foreground)] border-[var(--panel-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={checkStatus}
              disabled={processing}
            >
              Check Status
            </button>
          </div>

          {/* Status Display */}
          {status && (
            <div className="mt-4 p-3 rounded border" style={{ borderColor: 'var(--panel-border)' }}>
              <div className="text-sm font-medium mb-2" style={{ color: 'var(--foreground)' }}>
                Status
              </div>
              {status.success ? (
                <div className="space-y-1 text-sm" style={{ color: 'var(--muted)' }}>
                  <div>✅ Job ID: {status.result?.jobId}</div>
                  <div>📄 Total Records: {status.result?.totalRecords}</div>
                  <div>🏷️ Domains: {status.result?.domains?.join(', ')}</div>
                  <div>📊 Has Data: {status.result?.hasData ? 'Yes' : 'No'}</div>

                  {/* Embedding Status */}
                  <div
                    className="mt-2 pt-2 border-t"
                    style={{ borderColor: 'var(--panel-border)' }}
                  >
                    <div className="font-medium" style={{ color: 'var(--foreground)' }}>
                      Embedding Status:
                      <span
                        className={`ml-2 px-2 py-1 rounded text-xs ${
                          status.result?.embeddingStatus === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : status.result?.embeddingStatus === 'in_progress'
                            ? 'bg-yellow-100 text-yellow-800'
                            : status.result?.embeddingStatus === 'failed'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {status.result?.embeddingStatus || 'not_started'}
                      </span>
                    </div>

                    {status.result?.embeddingStatus === 'in_progress' && (
                      <div className="space-y-2">
                        <div className="text-xs">
                          ⏳ Started: {new Date(status.result.startedAt).toLocaleString()}
                        </div>

                        {/* Progress Bar */}
                        {status.result?.progress && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>
                                Progress: {status.result.progress.current}/
                                {status.result.progress.total}
                              </span>
                              <span>{status.result.progress.percentage}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${status.result.progress.percentage}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {status.result?.embeddingStatus === 'completed' && (
                      <div className="space-y-1 text-xs">
                        <div>
                          ✅ Completed: {new Date(status.result.completedAt).toLocaleString()}
                        </div>
                        <div>🧩 Total Chunks: {status.result.totalChunks}</div>
                        <div>⏱️ Processing Time: {status.result.processingTimeMs}ms</div>
                        {status.result.errors?.length > 0 && (
                          <div>⚠️ Errors: {status.result.errors.length}</div>
                        )}
                      </div>
                    )}

                    {(status.result?.embeddingStatus === 'failed' ||
                      status.result?.embeddingStatus === 'cancelled') && (
                      <div className="text-xs text-red-500">
                        {status.result?.embeddingStatus === 'cancelled'
                          ? '🚫 Cancelled'
                          : '❌ Failed'}
                        : {status.result.error}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-red-500">❌ Error: {status.error}</div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Search Panel */}
      <section
        className="rounded-xl border h-full flex flex-col"
        style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)' }}
      >
        <div className="p-4 border-b" style={{ borderColor: 'var(--panel-border)' }}>
          <h1 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>
            Search
          </h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Search processed embeddings.
          </p>
        </div>

        <div className="p-4 space-y-3">
          <label className="text-sm" style={{ color: 'var(--foreground)' }}>
            Search Query
          </label>
          <input
            className="border px-3 py-2 rounded w-full outline-none focus:ring"
            style={{
              borderColor: 'var(--panel-border)',
              background: 'var(--panel)',
              color: 'var(--foreground)',
            }}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !searching) search();
            }}
            placeholder="Search for a job ID or query"
          />

          <button
            className="px-3 py-2 rounded font-medium inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:translate-y-px bg-[var(--foreground)] text-[var(--background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={search}
            disabled={searching}
            aria-busy={searching}
          >
            {searching && (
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
            {searching ? 'Searching…' : 'Search'}
          </button>
        </div>

        {/* Search Results */}
        <div
          className="flex-1 overflow-auto border-t"
          style={{ borderColor: 'var(--panel-border)' }}
        >
          <div className="p-4">
            <div className="text-sm font-medium mb-2" style={{ color: 'var(--foreground)' }}>
              Results ({searchResults.length})
            </div>
            <div className="space-y-3">
              {searchResults.map((result, i) => (
                <div
                  key={i}
                  className="p-3 rounded border"
                  style={{ borderColor: 'var(--panel-border)' }}
                >
                  <div className="text-sm font-medium mb-1" style={{ color: 'var(--foreground)' }}>
                    {result.metadata?.title || result.metadata?.url}
                  </div>
                  <div className="text-xs mb-2" style={{ color: 'var(--muted)' }}>
                    Score: {result.score?.toFixed(3)} | Type: {result.metadata?.content_type} |
                    Language: {result.metadata?.language}
                  </div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>
                    {result.content?.substring(0, 200)}...
                  </div>
                </div>
              ))}
              {searchResults.length === 0 && !searching && (
                <div className="text-center text-sm py-8" style={{ color: 'var(--muted)' }}>
                  No results yet. Process embeddings first, then search.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
