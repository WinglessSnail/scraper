import { NextRequest, NextResponse } from 'next/server';
import { searchSimilarContent } from '@/lib/embedService';

export async function POST(request: NextRequest) {
  try {
    const { query, filters = {}, limit = 10 } = await request.json();

    if (!query) {
      return NextResponse.json({ error: 'Query required' }, { status: 400 });
    }

    const results = await searchSimilarContent(query, filters, limit);

    return NextResponse.json({
      success: true,
      results: results.map(doc => ({
        content: doc.pageContent,
        metadata: doc.metadata,
        score: doc.metadata.score || 0,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const query = url.searchParams.get('q');
    const limit = Math.min(Number(url.searchParams.get('limit') || '10'), 50);

    if (!query) {
      return NextResponse.json({ error: 'Query parameter "q" required' }, { status: 400 });
    }

    const filters: any = {};
    const jobId = url.searchParams.get('jobId');
    const contentType = url.searchParams.get('contentType');
    const source = url.searchParams.get('source');
    const language = url.searchParams.get('language');

    if (jobId) filters.job_id = jobId;
    if (contentType) filters.content_type = contentType;
    if (source) filters.source = source;
    if (language) filters.language = language;

    const results = await searchSimilarContent(query, filters, limit);

    return NextResponse.json({
      success: true,
      results: results.map(doc => ({
        content: doc.pageContent,
        metadata: doc.metadata,
        score: doc.metadata.score || 0,
      })),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
