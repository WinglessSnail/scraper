import { NextRequest, NextResponse } from 'next/server';
import { searchSimilarContent } from '@/lib/embedService';
import { QdrantClient } from '@qdrant/js-client-rest';

const QDRANT_URL = process.env.QDRANT_URL!;
const client = new QdrantClient({
  url: QDRANT_URL,
});

async function getAvailableCollections() {
  try {
    const collections = await client.getCollections();
    return collections.collections.map(c => ({
      name: c.name,
      pointsCount: (c as any).points_count || 0,
    }));
  } catch (error) {
    console.error('Error getting collections:', error);
    return [];
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('POST request received');
    const { query, filters = {}, limit = 10, jobId, domainName } = await request.json();
    console.log('Request body parsed:', { query, filters, jobId, domainName });

    if (!query) {
      return NextResponse.json({ error: 'Query required' }, { status: 400 });
    }

    // Extract jobId from filters if not provided directly
    const actualJobId = jobId || filters.job_id;
    console.log('Search request:', { query, filters, jobId, actualJobId, domainName });

    // Check if we have either jobId or domainName
    if (!actualJobId && !domainName) {
      return NextResponse.json(
        {
          error: 'Either jobId or domainName must be provided for search',
          availableCollections: await getAvailableCollections(),
        },
        { status: 400 }
      );
    }

    // Extract domain name from job data if jobId is provided
    let extractedDomainName = domainName;
    if (actualJobId && !domainName) {
      try {
        const fs = require('fs');
        const path = require('path');
        const jobFile = path.join(process.cwd(), 'data', 'jobs', `${actualJobId}.json`);
        if (fs.existsSync(jobFile)) {
          const jobData = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
          extractedDomainName = jobData.folderName; // folderName contains the domain name
          console.log('Extracted domain name:', extractedDomainName);
        }
      } catch (error) {
        console.warn(`Could not read job data for ${actualJobId}:`, error);
      }
    }

    const results = await searchSimilarContent(
      query,
      filters,
      limit,
      actualJobId,
      extractedDomainName
    );

    return NextResponse.json({
      success: true,
      results: results.map(doc => ({
        content: doc.pageContent,
        metadata: doc.metadata,
        score: doc.metadata.score || 0,
      })),
    });
  } catch (error) {
    console.error('Search error:', error);

    // Handle specific error types
    if (
      error instanceof Error &&
      error.message?.includes('Either jobId or domainName must be provided')
    ) {
      return NextResponse.json(
        {
          error: 'Either jobId or domainName must be provided for search',
          availableCollections: await getAvailableCollections(),
        },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message?.includes('Could not find collection')) {
      return NextResponse.json(
        {
          error: 'Collection not found',
          availableCollections: await getAvailableCollections(),
        },
        { status: 404 }
      );
    }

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
    const domainName = url.searchParams.get('domainName');
    const contentType = url.searchParams.get('contentType');
    const source = url.searchParams.get('source');
    const language = url.searchParams.get('language');

    // Check if we have either jobId or domainName
    if (!jobId && !domainName) {
      return NextResponse.json(
        {
          error: 'Either jobId or domainName must be provided for search',
          availableCollections: await getAvailableCollections(),
        },
        { status: 400 }
      );
    }

    if (jobId) filters.job_id = jobId;
    if (contentType) filters.content_type = contentType;
    if (source) filters.source = source;
    if (language) filters.language = language;

    const results = await searchSimilarContent(
      query,
      filters,
      limit,
      jobId || undefined,
      domainName || undefined
    );

    return NextResponse.json({
      success: true,
      results: results.map(doc => ({
        content: doc.pageContent,
        metadata: doc.metadata,
        score: doc.metadata.score || 0,
      })),
    });
  } catch (error) {
    console.error('Search error:', error);

    // Handle specific error types
    if (
      error instanceof Error &&
      error.message?.includes('Either jobId or domainName must be provided')
    ) {
      return NextResponse.json(
        {
          error: 'Either jobId or domainName must be provided for search',
          availableCollections: await getAvailableCollections(),
        },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message?.includes('Could not find collection')) {
      return NextResponse.json(
        {
          error: 'Collection not found',
          availableCollections: await getAvailableCollections(),
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
