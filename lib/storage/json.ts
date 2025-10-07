import fs from 'node:fs';
import path from 'node:path';

export type CrawlJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'stopped';

export interface CrawlJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: CrawlJobStatus;
  seeds: string[];
  maxPages: number;
  maxDepth: number;
  sameHostOnly: boolean;
  perHostDelayMs: number;
  pagesCrawled: number;
  error?: string;
}

export interface CrawledPage {
  url: string;
  status: number | null;
  title: string | null;
  contentText: string | null;
  links: string[];
  fetchedAt: string;
  depth: number;
}

const DATA_ROOT = path.join(process.cwd(), 'data');
const JOBS_DIR = path.join(DATA_ROOT, 'jobs');
const PAGES_DIR = path.join(DATA_ROOT, 'pages');

function ensureDirs(): void {
  for (const dir of [DATA_ROOT, JOBS_DIR, PAGES_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
}

export function writeJsonFile<T>(filePath: string, data: T): void {
  ensureDirs();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function readJsonFile<T>(filePath: string): T | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function jobFile(jobId: string): string {
  return path.join(JOBS_DIR, `${jobId}.json`);
}

export function pagesFile(jobId: string): string {
  return path.join(PAGES_DIR, `${jobId}.json`);
}

export function saveJob(job: CrawlJob): void {
  job.updatedAt = new Date().toISOString();
  writeJsonFile(jobFile(job.id), job);
}

export function loadJob(jobId: string): CrawlJob | null {
  return readJsonFile<CrawlJob>(jobFile(jobId));
}

export function appendPages(jobId: string, newPages: CrawledPage[]): void {
  ensureDirs();
  const file = pagesFile(jobId);
  let pages: CrawledPage[] = [];
  if (fs.existsSync(file)) {
    pages = readJsonFile<CrawledPage[]>(file) || [];
  }
  pages.push(...newPages);
  writeJsonFile(file, pages);
}

export function loadPages(jobId: string): CrawledPage[] {
  const pages = readJsonFile<CrawledPage[]>(pagesFile(jobId));
  return pages || [];
}
