import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { CrawlJob, saveJob } from '../../../lib/storage/json';
import { runCrawl } from '../../../lib/crawler';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({} as any));
  const seeds: string[] = Array.isArray(body?.seeds) ? body.seeds : [];
  if (seeds.length === 0) {
    return NextResponse.json({ error: 'seeds[] required' }, { status: 400 });
  }
  const jobId = crypto.randomUUID();
  const now = new Date().toISOString();
  const job: CrawlJob = {
    id: jobId,
    createdAt: now,
    updatedAt: now,
    status: 'pending',
    seeds,
    maxPages: Number(body?.maxPages ?? 50),
    maxDepth: Number(body?.maxDepth ?? 2),
    sameHostOnly: Boolean(body?.sameHostOnly ?? true),
    perHostDelayMs: Number(body?.perHostDelayMs ?? 250),
    pagesCrawled: 0,
  };
  saveJob(job);
  // fire-and-forget run (non-blocking)
  runCrawl(job).catch(() => {});
  return NextResponse.json({ jobId });
}
