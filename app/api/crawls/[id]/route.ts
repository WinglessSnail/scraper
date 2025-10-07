import { NextRequest, NextResponse } from 'next/server';
import { loadJob, loadPages, saveJob } from '../../../../lib/storage/json';

export async function GET(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const job = loadJob(id);
  if (!job) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const pages = loadPages(id);
  return NextResponse.json({ job, pages });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const job = loadJob(id);
  if (!job) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const body = await req.json().catch(() => ({} as any));
  if (body?.action === 'stop') {
    job.status = 'stopped';
    saveJob(job);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
