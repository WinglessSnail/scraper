import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { embedWebCrawlData } from '@/lib/embedService';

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

export async function POST(request: NextRequest) {
  try {
    const { jobId } = await request.json();

    if (!jobId) {
      return NextResponse.json({ error: 'Job ID required' }, { status: 400 });
    }

    // Check if already processing
    const existingStatus = readEmbeddingStatus(jobId);
    if (existingStatus?.status === 'in_progress') {
      return NextResponse.json(
        {
          success: false,
          error: 'Embedding already in progress for this job',
        },
        { status: 409 }
      );
    }

    // Read parsed data
    const records: any[] = [];
    const parsedDir = path.join(process.cwd(), 'data', 'parsed');

    if (fs.existsSync(parsedDir)) {
      for (const domain of fs.readdirSync(parsedDir)) {
        const domainPath = path.join(parsedDir, domain);
        if (!fs.statSync(domainPath).isDirectory()) continue;

        const jsonlFile = path.join(domainPath, `${jobId}.jsonl`);
        if (fs.existsSync(jsonlFile)) {
          const lines = fs.readFileSync(jsonlFile, 'utf8').trim().split('\n');
          for (const line of lines) {
            try {
              records.push(JSON.parse(line));
            } catch {}
          }
        }
      }
    }

    if (records.length === 0) {
      return NextResponse.json({ error: 'No data found' }, { status: 404 });
    }

    // Set status to in_progress
    writeEmbeddingStatus(jobId, {
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      totalRecords: records.length,
      domains: [...new Set(records.map(r => r.source))],
    });

    // Process embeddings asynchronously
    embedWebCrawlData(jobId, records)
      .then(result => {
        // Update status to completed
        writeEmbeddingStatus(jobId, {
          status: 'completed',
          startedAt: existingStatus?.startedAt || new Date().toISOString(),
          completedAt: new Date().toISOString(),
          totalRecords: records.length,
          domains: [...new Set(records.map(r => r.source))],
          totalChunks: result.totalChunks,
          processingTimeMs: result.processingTimeMs,
          errors: result.errors,
        });
      })
      .catch(error => {
        // Update status to failed
        writeEmbeddingStatus(jobId, {
          status: 'failed',
          startedAt: existingStatus?.startedAt || new Date().toISOString(),
          failedAt: new Date().toISOString(),
          totalRecords: records.length,
          domains: [...new Set(records.map(r => r.source))],
          error: error.message || 'Processing failed',
        });
      });

    return NextResponse.json({
      success: true,
      message: 'Embedding processing started',
      status: 'in_progress',
    });
  } catch (error) {
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const jobId = new URL(request.url).searchParams.get('jobId');

    if (!jobId) {
      return NextResponse.json({ error: 'Job ID required' }, { status: 400 });
    }

    // Check embedding status first
    const embeddingStatus = readEmbeddingStatus(jobId);

    // Count records
    let totalRecords = 0;
    const domains: string[] = [];
    const parsedDir = path.join(process.cwd(), 'data', 'parsed');

    if (fs.existsSync(parsedDir)) {
      for (const domain of fs.readdirSync(parsedDir)) {
        const domainPath = path.join(parsedDir, domain);
        if (!fs.statSync(domainPath).isDirectory()) continue;

        const jsonlFile = path.join(domainPath, `${jobId}.jsonl`);
        if (fs.existsSync(jsonlFile)) {
          domains.push(domain);
          const lines = fs.readFileSync(jsonlFile, 'utf8').trim().split('\n');
          totalRecords += lines.filter(line => line.trim()).length;
        }
      }
    }

    const result: any = {
      jobId,
      totalRecords,
      domains,
      hasData: totalRecords > 0,
    };

    // Add embedding status if available
    if (embeddingStatus) {
      result.embeddingStatus = embeddingStatus.status;
      result.startedAt = embeddingStatus.startedAt;

      if (embeddingStatus.status === 'completed') {
        result.completedAt = embeddingStatus.completedAt;
        result.totalChunks = embeddingStatus.totalChunks;
        result.processingTimeMs = embeddingStatus.processingTimeMs;
        result.errors = embeddingStatus.errors;
      } else if (embeddingStatus.status === 'failed') {
        result.failedAt = embeddingStatus.failedAt;
        result.error = embeddingStatus.error;
      }
    } else {
      result.embeddingStatus = 'not_started';
    }

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to get status' }, { status: 500 });
  }
}
