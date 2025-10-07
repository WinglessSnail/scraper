/**
 * GET /api/webcrawls/:id → { job, pages }
 *   - Reads job metadata and the last N JSONL records for this job
 * POST /api/webcrawls/:id { action: 'stop' }
 *   - Sets job status to 'stopped' (cooperative cancel)
 */
import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

/** Read up to the last maxLines JSONL records. */
function readLastJsonl(filePath: string, maxLines: number): any[] {
  if (!fs.existsSync(filePath)) return [];
  const data = fs.readFileSync(filePath, 'utf8');
  const lines = data.trim().split(/\r?\n/);
  const slice = lines.slice(-maxLines);
  const out: any[] = [];
  for (const line of slice) {
    try {
      out.push(JSON.parse(line));
    } catch {
      // skip bad line
    }
  }
  return out;
}

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const limitParam = url.searchParams.get('limit');
  const limit = Math.max(0, Number(limitParam ?? '50')) || 50;
  const jobPath = path.join(process.cwd(), 'data', 'jobs', `${id}.json`);
  if (!fs.existsSync(jobPath)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
  const pages: any[] = [];
  if (Array.isArray(job?.seeds)) {
    for (const seed of job.seeds) {
      try {
        const domain = new URL(seed).host.replace(/[:/\\]/g, '_');
        const file = path.join(process.cwd(), 'data', 'parsed', domain, `${id}.jsonl`);
        const recs = readLastJsonl(file, limit);
        // normalize shape a bit for UI reuse
        for (const r of recs) {
          pages.push({ url: r.url, title: r.title, source: r.source });
        }
      } catch {
        // ignore seed parse errors
      }
    }
  }
  return NextResponse.json({ job, pages });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const jobPath = path.join(process.cwd(), 'data', 'jobs', `${id}.json`);
  if (!fs.existsSync(jobPath)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
  const body = await req.json().catch(() => ({} as any));
  if (body?.action === 'stop') {
    job.status = 'stopped';
    job.updatedAt = new Date().toISOString();
    fs.writeFileSync(jobPath, JSON.stringify(job, null, 2));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
