import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface WebCrawlJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  seeds: string[];
  pagesCrawled: number;
  error?: string;
  maxPages?: number;
  maxDepth?: number;
  sameHostOnly?: boolean;
}

export interface WebCrawlPageRecord {
  id: string;
  url: string;
  title: string | null;
  text: string;
  timestamp: string;
  source: string; // domain
  html_path: string; // relative to project root
}

const DATA_ROOT = path.join(process.cwd(), 'data');
const RAW_DIR = path.join(DATA_ROOT, 'raw');
const PARSED_DIR = path.join(DATA_ROOT, 'parsed');
const JOBS_DIR = path.join(DATA_ROOT, 'jobs');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeFileAtomic(filePath: string, content: string | Buffer) {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, filePath);
}

function appendJsonl(filePath: string, record: unknown) {
  ensureDir(path.dirname(filePath));
  fs.appendFileSync(filePath, JSON.stringify(record) + '\n', 'utf8');
}

function domainFromUrl(u: string): string {
  try {
    return new URL(u).host.replace(/[:/\\]/g, '_');
  } catch {
    return 'unknown';
  }
}

function normalizeUrl(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

function isSameHost(target: URL, seeds: URL[]): boolean {
  const seedHosts = new Set(seeds.map(s => s.host));
  return seedHosts.has(target.host);
}

function cleanTextFromHtml(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  return withoutScripts
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchHtml(targetUrl: string): Promise<string> {
  const resp = await axios.get(targetUrl, {
    responseType: 'text',
    headers: {
      'user-agent': process.env.CRAWLER_UA || 'ts-web-crawler/0.1 (+https://example.local)',
    },
    maxRedirects: 5,
    timeout: 30000,
    validateStatus: () => true,
  });
  if (resp.status >= 400) throw new Error(`HTTP ${resp.status}`);
  return resp.data as string;
}

function extractTitle(html: string): string | null {
  const $ = cheerio.load(html);
  const t = $('title').first().text().trim();
  return t || null;
}

function idFor(url: string, text: string): string {
  return crypto
    .createHash('sha1')
    .update(url + '\n' + text.slice(0, 512))
    .digest('hex');
}

function readJobStatus(
  jobId: string
): 'pending' | 'running' | 'completed' | 'failed' | 'stopped' | null {
  try {
    const raw = fs.readFileSync(path.join(JOBS_DIR, `${jobId}.json`), 'utf8');
    const j = JSON.parse(raw);
    return j?.status ?? null;
  } catch {
    return null;
  }
}

export async function runWebCrawl(job: WebCrawlJob): Promise<void> {
  ensureDir(RAW_DIR);
  ensureDir(PARSED_DIR);
  job.status = 'running';
  job.updatedAt = new Date().toISOString();
  writeFileAtomic(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job, null, 2));

  const maxPages = Number(job.maxPages ?? 25);
  const maxDepth = Number(job.maxDepth ?? 2);
  const sameHostOnly = Boolean(job.sameHostOnly ?? true);

  const seeds = job.seeds.map(s => new URL(s));
  const visited = new Set<string>();
  const queue: Array<{ url: string; depth: number }> = [];
  for (const s of seeds) {
    const norm = normalizeUrl(s.toString());
    if (norm) queue.push({ url: norm, depth: 0 });
  }

  while (queue.length > 0 && job.pagesCrawled < maxPages) {
    // allow stop via job file refresh
    const statusNow = readJobStatus(job.id);
    if (statusNow === 'stopped') {
      job.status = 'stopped';
      break;
    }

    const { url: currentUrl, depth } = queue.shift()!;
    if (visited.has(currentUrl)) continue;
    visited.add(currentUrl);

    try {
      // check stop before fetching
      if (readJobStatus(job.id) === 'stopped') {
        job.status = 'stopped';
        break;
      }
      const html = await fetchHtml(currentUrl);
      // check stop immediately after fetch as well
      if (readJobStatus(job.id) === 'stopped') {
        job.status = 'stopped';
        break;
      }
      const text = cleanTextFromHtml(html);
      const title = extractTitle(html);
      const domain = domainFromUrl(currentUrl);
      const base = crypto.createHash('sha1').update(currentUrl).digest('hex').slice(0, 16);
      const rawPath = path.join(RAW_DIR, domain, `${base}.html`);
      writeFileAtomic(rawPath, html);
      const record: WebCrawlPageRecord = {
        id: idFor(currentUrl, text),
        url: currentUrl,
        title,
        text,
        timestamp: new Date().toISOString(),
        source: domain,
        html_path: path.relative(process.cwd(), rawPath),
      };
      const out = path.join(PARSED_DIR, domain, `${job.id}.jsonl`);
      if (readJobStatus(job.id) !== 'stopped') appendJsonl(out, record);
      job.pagesCrawled += 1;
      job.updatedAt = new Date().toISOString();
      writeFileAtomic(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job, null, 2));
      if (readJobStatus(job.id) === 'running') {
        console.log(`[ok] ${currentUrl} -> ${record.html_path}`);
      }

      if (depth < maxDepth && readJobStatus(job.id) !== 'stopped') {
        // discover links using cheerio
        const $ = cheerio.load(html);
        const links = new Set<string>();
        $('a[href]').each((_, el) => {
          const href = String($(el).attr('href') || '');
          try {
            const abs = new URL(href, currentUrl);
            if (sameHostOnly && !isSameHost(abs, seeds)) return;
            const norm = normalizeUrl(abs.toString());
            if (norm && !visited.has(norm)) links.add(norm);
          } catch {
            // ignore bad href
          }
        });
        for (const l of links) {
          queue.push({ url: l, depth: depth + 1 });
          if (queue.length > maxPages * 2) break;
        }
      }
    } catch (err: any) {
      job.error = String(err?.message || err);
      job.updatedAt = new Date().toISOString();
      writeFileAtomic(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job, null, 2));
      if (readJobStatus(job.id) === 'running') {
        console.error(`[fail] ${currentUrl} -> ${job.error}`);
      }
    }
  }

  if (job.status === 'running') job.status = 'completed';
  job.updatedAt = new Date().toISOString();
  writeFileAtomic(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job, null, 2));
}
