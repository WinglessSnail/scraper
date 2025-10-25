import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const limit = Math.min(Number(new URL(req.url).searchParams.get('limit') || '50'), 100);

  const jobPath = path.join(process.cwd(), 'data', 'jobs', `${id}.json`);
  if (!fs.existsSync(jobPath)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
  const pages: any[] = [];

  // Use the job's folderName if available, otherwise fall back to domain-based naming
  const folderName = job.folderName || new URL(job.seeds[0]).host.replace(/[:/\\]/g, '_');
  const file = path.join(process.cwd(), 'data', 'parsed', folderName, `${id}.jsonl`);

  if (fs.existsSync(file)) {
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n').slice(-limit);
    for (const line of lines) {
      try {
        const page = JSON.parse(line);
        pages.push({ url: page.url, title: page.title, source: page.source });
      } catch {}
    }
  }

  return NextResponse.json({ job, pages });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { action } = await req.json();

  const jobPath = path.join(process.cwd(), 'data', 'jobs', `${id}.json`);
  if (!fs.existsSync(jobPath)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  if (action === 'stop') {
    const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
    job.status = 'stopped';
    job.updatedAt = new Date().toISOString();
    fs.writeFileSync(jobPath, JSON.stringify(job, null, 2));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
