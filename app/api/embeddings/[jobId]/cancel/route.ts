import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

const DATA_ROOT = path.join(process.cwd(), 'data');
const EMBEDDING_STATUS_DIR = path.join(DATA_ROOT, 'embedding-status');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeEmbeddingStatus(jobId: string, status: any) {
  ensureDir(EMBEDDING_STATUS_DIR);
  const statusFile = path.join(EMBEDDING_STATUS_DIR, `${jobId}.json`);
  fs.writeFileSync(statusFile, JSON.stringify(status, null, 2));
}

function readEmbeddingStatus(jobId: string): any {
  const statusFile = path.join(EMBEDDING_STATUS_DIR, `${jobId}.json`);
  if (fs.existsSync(statusFile)) {
    try {
      return JSON.parse(fs.readFileSync(statusFile, 'utf8'));
    } catch {
      return null;
    }
  }
  return null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;

    if (!jobId) {
      return NextResponse.json({ error: 'Job ID required' }, { status: 400 });
    }

    // Read current status
    const currentStatus = readEmbeddingStatus(jobId);

    if (!currentStatus) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // Only allow cancellation of in-progress jobs
    if (currentStatus.status !== 'in_progress') {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot cancel job with status: ${currentStatus.status}`,
        },
        { status: 400 }
      );
    }

    // Mark job as cancelled
    writeEmbeddingStatus(jobId, {
      ...currentStatus,
      status: 'cancelled',
      cancelled: true,
      cancelledAt: new Date().toISOString(),
      error: 'Job cancelled by user',
    });

    return NextResponse.json({
      success: true,
      message: 'Job cancellation requested',
      status: 'cancelled',
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to cancel job' }, { status: 500 });
  }
}
