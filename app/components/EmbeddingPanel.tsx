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
  const [searchIdentifier, setSearchIdentifier] = useState('');
  const [availableCollections, setAvailableCollections] = useState<any[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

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

  // Helper function to detect if input is a job ID (UUID format) or domain name
  function isJobId(input: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(input.trim());
  }

  async function search() {
    if (!searchQuery.trim()) return;

    setSearching(true);
    setSearchResults([]);
    setSearchError(null);

    try {
      const searchParams: any = {
        query: searchQuery.trim(),
        limit: 10,
      };

      // Add either jobId or domainName based on input format
      if (searchIdentifier.trim()) {
        if (isJobId(searchIdentifier.trim())) {
          searchParams.jobId = searchIdentifier.trim();
        } else {
          searchParams.domainName = searchIdentifier.trim();
        }
      }

      const resp = await fetch('/api/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(searchParams),
      });

      const data = await resp.json();

      if (data.success) {
        setSearchResults(data.results || []);
        setSearchError(null);
      } else {
        setSearchError(data.error);
        if (data.availableCollections) {
          setAvailableCollections(data.availableCollections);
        }
      }
    } catch (error) {
      setSearchError('Search failed: ' + error);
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
    <div className="grid md:grid-cols-2 gap-6 h-[56vh]">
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

          {/* Status Display - Fixed height to prevent layout shift */}
          <div className="mt-4 h-32">
            {status && (
              <div className="p-3 rounded border" style={{ borderColor: 'var(--panel-border)' }}>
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
                      className="mt-3 pt-3 border-t"
                      style={{ borderColor: 'var(--panel-border)' }}
                    >
                      <div className="flex items-center mb-2">
                        <span
                          className="font-medium text-sm"
                          style={{ color: 'var(--foreground)' }}
                        >
                          Embedding Status:
                        </span>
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
                        <div className="space-y-2 mt-2">
                          <div className="text-xs" style={{ color: 'var(--muted)' }}>
                            ⏳ Started: {new Date(status.result.startedAt).toLocaleString()}
                          </div>

                          {/* Progress Bar */}
                          {status.result?.progress && (
                            <div className="space-y-1">
                              <div
                                className="flex justify-between text-xs"
                                style={{ color: 'var(--muted)' }}
                              >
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
                        <div className="space-y-1 text-xs mt-2" style={{ color: 'var(--muted)' }}>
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
                        <div className="text-xs text-red-500 mt-2">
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
        </div>
      </section>

      {/* Search Panel */}
      <section
        className="rounded-xl border h-full flex flex-col overflow-hidden"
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

        <div className="p-2 space-y-2 flex-shrink-0">
          {/* Compact horizontal form layout */}
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="text-xs block mb-1" style={{ color: 'var(--foreground)' }}>
                Search Query
              </label>
              <input
                className="border px-2 py-1.5 rounded w-full outline-none focus:ring text-sm"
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
                placeholder="Enter your search query"
              />
            </div>

            <div className="flex-1">
              <label className="text-xs block mb-1" style={{ color: 'var(--foreground)' }}>
                Job ID or Domain (optional)
              </label>
              <input
                className="border px-2 py-1.5 rounded w-full outline-none focus:ring text-sm"
                style={{
                  borderColor: 'var(--panel-border)',
                  background: 'var(--panel)',
                  color: 'var(--foreground)',
                }}
                value={searchIdentifier}
                onChange={e => setSearchIdentifier(e.target.value)}
                placeholder="cc56ab2a-b3f7-482a-8ede-d40ea3d7df8d or webgozaran-ir"
              />
            </div>

            <button
              className="px-3 py-1.5 rounded font-medium inline-flex items-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:translate-y-px bg-[var(--foreground)] text-[var(--background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] text-sm"
              onClick={search}
              disabled={searching || !searchIdentifier.trim()}
              aria-busy={searching}
            >
              {searching && (
                <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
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

          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Provide either a Job ID (UUID format) or Domain Name to search a specific collection
          </div>

          {/* Search Error Display */}
          {searchError && (
            <div className="p-2 rounded border bg-red-50 border-red-200">
              <div className="text-xs text-red-600 font-medium mb-1">Search Error</div>
              <div className="text-xs text-red-500">{searchError}</div>

              {/* Available Collections */}
              {availableCollections.length > 0 && (
                <div className="mt-1">
                  <div className="text-xs text-red-600 font-medium mb-1">
                    Available Collections:
                  </div>
                  <div className="space-y-0.5">
                    {availableCollections.map((collection, i) => (
                      <div key={i} className="text-xs text-red-500">
                        • {collection.name} ({collection.pointsCount} points)
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search Results */}
        <div
          className="flex-1 overflow-hidden flex flex-col border-t"
          style={{ borderColor: 'var(--panel-border)' }}
        >
          <div
            className="p-3 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--panel-border)' }}
          >
            <div className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              Results ({searchResults.length})
            </div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              {searchResults.length > 0 ? 'Scroll to view all' : ''}
            </div>
          </div>
          <div className="flex-1 overflow-auto">
            <div className="divide-y" style={{ borderColor: 'var(--panel-border)' }}>
              {searchResults.map((result, i) => (
                <div key={i} className="p-3">
                  <div
                    className="text-sm font-medium mb-1 truncate"
                    style={{ color: 'var(--foreground)' }}
                  >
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
                <div className="p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
                  {searchError
                    ? 'Search failed. Check error above.'
                    : 'No results found. Try a different query or check your collection selection.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
