import { appendPages, CrawlJob, CrawledPage, saveJob } from './storage/json';

function normalizeUrl(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    u.hash = '';
    // Drop common tracking params
    const paramsToDrop = new Set([
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'gclid',
      'fbclid',
    ]);
    for (const [k] of Array.from(u.searchParams.entries())) {
      if (paramsToDrop.has(k)) u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return null;
  }
}

function isSameHost(target: URL, seeds: URL[]): boolean {
  const seedHosts = new Set(seeds.map(s => s.host));
  return seedHosts.has(target.host);
}

function extractLinks(html: string, baseUrl: URL): string[] {
  const hrefs = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"'#?\s>]+(?:\?[^"'#\s>]*)?)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null) {
    const href = m[1];
    try {
      const abs = new URL(href, baseUrl);
      const norm = normalizeUrl(abs.toString());
      if (norm) hrefs.add(norm);
    } catch {
      // ignore
    }
  }
  return Array.from(hrefs);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(res => setTimeout(res, ms));
}

export async function runCrawl(job: CrawlJob): Promise<void> {
  const seeds = job.seeds.map(s => new URL(s));
  const visited = new Set<string>();
  const queue: Array<{ url: string; depth: number }> = [];
  for (const s of seeds) {
    const norm = normalizeUrl(s.toString());
    if (norm) queue.push({ url: norm, depth: 0 });
  }

  job.status = 'running';
  saveJob(job);

  while (queue.length > 0 && job.pagesCrawled < job.maxPages && job.status === 'running') {
    const { url, depth } = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);

    const urlObj = new URL(url);
    if (job.sameHostOnly && !isSameHost(urlObj, seeds)) {
      continue;
    }

    // politeness: simple fixed delay per request
    if (job.perHostDelayMs > 0) await sleep(job.perHostDelayMs);

    let status: number | null = null;
    let title: string | null = null;
    let contentText: string | null = null;
    let links: string[] = [];
    const fetchedAt = new Date().toISOString();

    try {
      const resp = await fetch(url, {
        redirect: 'follow',
        headers: { 'user-agent': 'json-crawler/0.1 (+https://example.local)' },
      });
      status = resp.status;
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('text/html')) {
        // store metadata only for non-HTML
        appendPages(job.id, [
          { url, status, title: null, contentText: null, links: [], fetchedAt, depth },
        ]);
        job.pagesCrawled += 1;
        saveJob(job);
        continue;
      }
      const html = await resp.text();
      // naive title
      const m = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
      title = m ? m[1].trim() : null;
      // naive text extraction: strip tags and collapse whitespace
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      contentText = text.slice(0, 20000);

      links = extractLinks(html, urlObj).filter(l => {
        try {
          const u = new URL(l);
          return !job.sameHostOnly || isSameHost(u, seeds);
        } catch {
          return false;
        }
      });

      appendPages(job.id, [
        { url, status, title, contentText, links, fetchedAt, depth } as CrawledPage,
      ]);
      job.pagesCrawled += 1;
      saveJob(job);

      if (depth < job.maxDepth) {
        for (const child of links) {
          if (!visited.has(child)) queue.push({ url: child, depth: depth + 1 });
          if (queue.length > job.maxPages * 2) queue.length = job.maxPages * 2; // cap
        }
      }
    } catch (err: any) {
      appendPages(job.id, [
        { url, status: null, title: null, contentText: null, links: [], fetchedAt, depth },
      ]);
      job.pagesCrawled += 1;
      job.error = String(err?.message || err);
      saveJob(job);
    }
  }

  if (job.status === 'running') {
    job.status = 'completed';
  }
  saveJob(job);
}
