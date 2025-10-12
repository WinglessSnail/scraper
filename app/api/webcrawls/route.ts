import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { runWebCrawl, WebCrawlJob } from '@/lib/webcrawler';

export async function POST(req: NextRequest) {
  const { seeds, maxPages, maxDepth } = await req.json();

  if (!seeds?.length) {
    return NextResponse.json({ error: 'seeds required' }, { status: 400 });
  }

  const jobId = crypto.randomUUID();
  const job: WebCrawlJob = {
    id: jobId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending',
    seeds,
    pagesCrawled: 0,
    maxPages,
    maxDepth,
    sameHostOnly: true,
  };

  const jobsDir = path.join(process.cwd(), 'data', 'jobs');
  fs.mkdirSync(jobsDir, { recursive: true });
  fs.writeFileSync(path.join(jobsDir, `${jobId}.json`), JSON.stringify(job, null, 2));

  runWebCrawl(job).catch(console.error);
  return NextResponse.json({ jobId });
}
