// embedder.ts
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { Document } from '@langchain/core/documents';
import { cleanForEmbedding } from './textProcessing';
import { classifyContent } from './classifier';
import {
  getQdrantVectorStore,
  getJobCollectionName,
  getExistingUrlsFromCollection,
  deletePointsByUrl,
  deleteJobData,
  getPointsByJobId,
} from './qdrant';
import { QdrantClient } from '@qdrant/js-client-rest';
import { extractDomainName } from './utils';
import { mistralEmbedding } from './mistral';

const QDRANT_URL = process.env.QDRANT_URL!;
const client = new QdrantClient({
  url: QDRANT_URL,
});

// Progress callback type for tracking embedding progress
export type ProgressCallback = (current: number, total: number) => void;

// Check if job is cancelled by reading status file
function isJobCancelled(jobId: string): boolean {
  try {
    const fs = require('fs');
    const path = require('path');
    const statusFile = path.join(process.cwd(), 'data', 'embedding-status', `${jobId}.json`);
    if (fs.existsSync(statusFile)) {
      const status = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
      return status.cancelled === true;
    }
  } catch {
    // If we can't read the status, assume not cancelled
  }
  return false;
}

export async function embedWebCrawlData(
  jobId: string,
  pages: any[],
  onProgress?: ProgressCallback,
  options: {
    enableDeduplication?: boolean;
    replaceExisting?: boolean;
  } = {}
) {
  const start = Date.now();
  const { enableDeduplication = true, replaceExisting = true } = options;

  // Extract domain name from the first page for collection naming
  const domainName = pages.length > 0 ? extractDomainName(pages[0].url) : undefined;

  // Get job-specific collection name using domain name
  const collectionName = await getJobCollectionName(jobId, domainName);
  const vectorStore = await getQdrantVectorStore(collectionName);

  let totalChunks = 0;
  const errors: string[] = [];

  // DEDUPLICATION: Get existing URLs if deduplication is enabled
  let existingUrls = new Set<string>();
  if (enableDeduplication) {
    console.log('Checking for existing URLs in collection...');
    existingUrls = await getExistingUrlsFromCollection(collectionName);
  }

  // Filter pages based on deduplication settings
  let pagesToProcess = pages;
  let urlsToReplace: string[] = [];

  if (enableDeduplication) {
    const newPages = pages.filter(page => !existingUrls.has(page.url));
    const existingPages = pages.filter(page => existingUrls.has(page.url));

    pagesToProcess = newPages;
    urlsToReplace = existingPages.map(page => page.url);

    console.log(`Found ${pages.length} total pages:`);
    console.log(`  - ${newPages.length} new pages (will be added)`);
    console.log(
      `  - ${existingPages.length} existing pages (will be ${
        replaceExisting ? 'replaced' : 'skipped'
      })`
    );

    if (replaceExisting && urlsToReplace.length > 0) {
      console.log(`Replacing existing content for ${urlsToReplace.length} URLs...`);
      await deletePointsByUrl(collectionName, urlsToReplace);
      // Add the existing pages back to processing since we deleted them
      pagesToProcess = pages; // Process all pages since we deleted the existing ones
    }
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
    separators: ['\n\n', '\n', '. ', '؟ ', ' '],
  });

  const docs: Document[] = [];

  // Process pages with progress tracking
  for (let i = 0; i < pagesToProcess.length; i++) {
    const page = pagesToProcess[i];

    // Check for cancellation before processing each page
    if (isJobCancelled(jobId)) {
      throw new Error('Job cancelled by user');
    }

    // Report progress every 5 pages or at the end
    if (onProgress && (i % 5 === 0 || i === pagesToProcess.length - 1)) {
      onProgress(i + 1, pagesToProcess.length);
    }
    try {
      const { cleaned, language } = cleanForEmbedding(page.text);
      if (!cleaned || cleaned.length < 50) continue;

      const { contentType } = classifyContent(page.url, page.title, cleaned);
      const chunks = await splitter.splitText(cleaned);
      totalChunks += chunks.length;

      chunks.forEach((chunk, i) =>
        docs.push(
          new Document({
            pageContent: chunk,
            metadata: {
              job_id: jobId,
              content_type: contentType,
              source: page.source,
              language,
              url: page.url,
              title: page.title,
              timestamp: page.timestamp,
              chunk_index: i,
              total_chunks: chunks.length,
            },
          })
        )
      );
    } catch (err) {
      errors.push(`Error processing ${page.url}: ${err}`);
    }
  }

  // Process documents in batches to avoid Qdrant token limits and rate limits
  const BATCH_SIZE = 10; // Reduced batch size for rate limiting
  const DELAY_MS = 2000; // 2 second delay between batches

  try {
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      // Check for cancellation before each batch
      if (isJobCancelled(jobId)) {
        throw new Error('Job cancelled by user');
      }

      const batch = docs.slice(i, i + BATCH_SIZE);

      // Retry logic for rate limiting
      let retries = 3;
      let success = false;

      while (retries > 0 && !success) {
        try {
          await vectorStore.addDocuments(batch);
          success = true;
          console.log(
            `Processed batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(
              docs.length / BATCH_SIZE
            )}`
          );

          // Update progress to show database saving progress
          if (onProgress) {
            const savedDocs = Math.min(i + BATCH_SIZE, docs.length);
            onProgress(savedDocs, docs.length);
          }
        } catch (err: any) {
          if (
            err.message?.includes('429') ||
            err.message?.includes('rate') ||
            err.message?.includes('capacity')
          ) {
            retries--;
            if (retries > 0) {
              const delay = DELAY_MS * (4 - retries); // Exponential backoff
              console.log(`Rate limit hit, retrying in ${delay}ms... (${retries} retries left)`);
              await new Promise(resolve => setTimeout(resolve, delay));
            } else {
              throw err;
            }
          } else {
            throw err;
          }
        }
      }

      // Add delay between batches to avoid rate limiting
      if (i + BATCH_SIZE < docs.length) {
        await new Promise(resolve => setTimeout(resolve, DELAY_MS));
      }
    }

    // Force indexing after all documents are added
    try {
      await client.updateCollection(collectionName, {
        optimizers_config: {
          indexing_threshold: 0, // Force indexing immediately
        },
        hnsw_config: {
          full_scan_threshold: 10000, // Ensure we use indexing, not full scan
        },
      });
      console.log(`Forced indexing for collection ${collectionName}`);
    } catch (error) {
      console.warn(`Could not force indexing for ${collectionName}:`, error);
    }
  } catch (err) {
    errors.push(`Error saving to Qdrant: ${err}`);
  }

  return {
    jobId,
    totalPages: pages.length,
    pagesProcessed: pagesToProcess.length,
    pagesSkipped: pages.length - pagesToProcess.length,
    totalChunks,
    errors,
    processingTimeMs: Date.now() - start,
  };
}

export async function searchSimilarContent(
  query: string,
  filters: any = {},
  limit = 10,
  jobId?: string,
  domainName?: string
) {
  console.log(`Search function called with jobId: ${jobId}, domainName: ${domainName}`);
  console.log(`Query: "${query}", Filters:`, filters);

  if (!jobId && !domainName) {
    throw new Error('Either jobId or domainName must be provided for search');
  }

  // Try to find the collection for this specific job/domain
  let collectionName: string;
  try {
    collectionName = await getJobCollectionName(jobId || 'dummy', domainName);
    console.log(`Using collection: ${collectionName} for job: ${jobId}, domain: ${domainName}`);
  } catch (error) {
    throw new Error(`Could not find collection for job ${jobId}, domain ${domainName}: ${error}`);
  }

  const vectorStore = await getQdrantVectorStore(collectionName);

  // Convert filters to Qdrant format
  let qdrantFilter: any = undefined;
  if (Object.keys(filters).length > 0) {
    const mustConditions = Object.entries(filters).map(([key, value]) => ({
      key: key, // The metadata fields are directly in the payload
      match: { value },
    }));

    qdrantFilter = {
      must: mustConditions,
    };
  }

  console.log(`Searching in collection: ${collectionName} with filter:`, qdrantFilter);

  // Use Qdrant client directly for search with filters
  let results: any[] = [];

  if (qdrantFilter) {
    // Use Qdrant client directly for filtered search
    const searchResult = await client.search(collectionName, {
      vector: await mistralEmbedding.embedQuery(query),
      limit,
      filter: qdrantFilter,
      with_payload: true,
    });

    results = searchResult.map(point => ({
      pageContent: point.payload?.content || '',
      metadata: {
        ...(point.payload?.metadata || {}),
        score: point.score,
      },
    }));
  } else {
    // Use LangChain for unfiltered search
    const langchainResults = await vectorStore.similaritySearchWithScore(query, limit);
    results = langchainResults.map(r => r[0]);
  }
  return results;
}

/**
 * Clean up old job data from a collection
 */
export async function cleanupOldJobData(
  jobId: string,
  domainName?: string,
  options: {
    keepLatest?: boolean;
    deleteAll?: boolean;
  } = {}
): Promise<{ deletedPoints: number; message: string }> {
  const { keepLatest = false, deleteAll = false } = options;

  try {
    const collectionName = await getJobCollectionName(jobId, domainName);

    if (deleteAll) {
      // Delete all data from this specific job
      await deleteJobData(collectionName, jobId);
      return {
        deletedPoints: 0, // We don't track exact count in deleteJobData
        message: `Deleted all data for job ${jobId}`,
      };
    }

    if (keepLatest) {
      // This would require more complex logic to keep only the latest version of each URL
      // For now, we'll implement a simple approach
      console.log(`Keeping latest versions for job ${jobId} - feature not yet implemented`);
      return {
        deletedPoints: 0,
        message: `Keep latest feature not yet implemented for job ${jobId}`,
      };
    }

    return {
      deletedPoints: 0,
      message: `No cleanup performed for job ${jobId}`,
    };
  } catch (error) {
    console.error(`Error cleaning up job data:`, error);
    throw error;
  }
}

/**
 * Get statistics about a collection
 */
export async function getCollectionStats(
  jobId: string,
  domainName?: string
): Promise<{
  totalPoints: number;
  totalUrls: number;
  jobPoints: number;
  collectionName: string;
}> {
  try {
    const collectionName = await getJobCollectionName(jobId, domainName);
    const existingUrls = await getExistingUrlsFromCollection(collectionName);

    // Get total points in collection
    const client = new (await import('@qdrant/js-client-rest')).QdrantClient({
      url: process.env.QDRANT_URL!,
    });

    const collectionInfo = await client.getCollection(collectionName);
    const totalPoints = collectionInfo.points_count || 0;

    // Get points for this specific job
    const jobPointIds = await getPointsByJobId(collectionName, jobId);

    return {
      totalPoints,
      totalUrls: existingUrls.size,
      jobPoints: jobPointIds.length,
      collectionName,
    };
  } catch (error) {
    console.error(`Error getting collection stats:`, error);
    throw error;
  }
}
