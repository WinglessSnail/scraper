/**
 * POST /api/webcrawls
 * Create and start a new web crawl job.
 * Body: { seeds: string[], maxPages?, maxDepth?, sameHostOnly? }
 * Response: { jobId }
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import path from 'node:path';
import { runWebCrawl, WebCrawlJob } from '../../../lib/webcrawler';
import fs from 'node:fs';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({} as any));
  const seeds: string[] = Array.isArray(body?.seeds) ? body.seeds : [];
  if (seeds.length === 0) {
    return NextResponse.json({ error: 'seeds[] required' }, { status: 400 });
  }
  const jobId = crypto.randomUUID();
  const now = new Date().toISOString();
  const job: WebCrawlJob = {
    id: jobId,
    createdAt: now,
    updatedAt: now,
    status: 'pending',
    seeds,
    pagesCrawled: 0,
    maxPages: body?.maxPages != null ? Number(body.maxPages) : undefined,
    maxDepth: body?.maxDepth != null ? Number(body.maxDepth) : undefined,
    sameHostOnly: body?.sameHostOnly != null ? Boolean(body.sameHostOnly) : true,
  };
  const jobsDir = path.join(process.cwd(), 'data', 'jobs');
  if (!fs.existsSync(jobsDir)) fs.mkdirSync(jobsDir, { recursive: true });
  fs.writeFileSync(path.join(jobsDir, `${jobId}.json`), JSON.stringify(job, null, 2));
  runWebCrawl(job).catch(() => {});
  return NextResponse.json({ jobId });
}

