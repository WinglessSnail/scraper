import { QdrantClient } from '@qdrant/js-client-rest';
import { QdrantVectorStore } from '@langchain/qdrant';
import { mistralEmbedding } from './mistral';
import { generateUniqueCollectionName } from './utils';

const QDRANT_URL = process.env.QDRANT_URL!;

const client = new QdrantClient({
  url: QDRANT_URL,
});

/**
 * Get all existing URLs from a collection for deduplication
 */
export async function getExistingUrlsFromCollection(collectionName: string): Promise<Set<string>> {
  try {
    const urls = new Set<string>();
    let nextPageOffset: string | undefined = undefined;

    // Scroll through all points in batches
    do {
      const result = await client.scroll(collectionName, {
        limit: 1000,
        offset: nextPageOffset,
        with_payload: true,
        filter: {
          must: [{ key: 'url', match: { any: [] } }],
        },
      });

      result.points.forEach(point => {
        if (point.payload?.url && typeof point.payload.url === 'string') {
          urls.add(point.payload.url);
        }
      });

      nextPageOffset =
        typeof result.next_page_offset === 'string' ? result.next_page_offset : undefined;
    } while (nextPageOffset);

    console.log(`Found ${urls.size} existing URLs in collection ${collectionName}`);
    return urls;
  } catch (error) {
    console.warn(`Could not get existing URLs from collection ${collectionName}:`, error);
    return new Set<string>();
  }
}

/**
 * Delete points by URL from a collection
 */
export async function deletePointsByUrl(collectionName: string, urls: string[]): Promise<void> {
  try {
    const pointsToDelete: string[] = [];

    for (const url of urls) {
      const result = await client.scroll(collectionName, {
        limit: 100,
        with_payload: true,
        filter: {
          must: [{ key: 'url', match: { value: url } }],
        },
      });

      result.points.forEach(point => {
        pointsToDelete.push(String(point.id));
      });
    }

    if (pointsToDelete.length > 0) {
      await client.delete(collectionName, {
        points: pointsToDelete,
      });
      console.log(`Deleted ${pointsToDelete.length} points for ${urls.length} URLs`);
    }
  } catch (error) {
    console.error(`Error deleting points by URL:`, error);
    throw error;
  }
}

/**
 * Get points by job ID for cleanup
 */
export async function getPointsByJobId(collectionName: string, jobId: string): Promise<string[]> {
  try {
    const pointIds: string[] = [];
    let nextPageOffset: string | undefined = undefined;

    do {
      const result = await client.scroll(collectionName, {
        limit: 1000,
        offset: nextPageOffset,
        with_payload: true,
        filter: {
          must: [{ key: 'job_id', match: { value: jobId } }],
        },
      });

      result.points.forEach(point => {
        pointIds.push(String(point.id));
      });

      nextPageOffset =
        typeof result.next_page_offset === 'string' ? result.next_page_offset : undefined;
    } while (nextPageOffset);

    return pointIds;
  } catch (error) {
    console.error(`Error getting points by job ID:`, error);
    return [];
  }
}

/**
 * Delete all points from a specific job
 */
export async function deleteJobData(collectionName: string, jobId: string): Promise<void> {
  try {
    const pointIds = await getPointsByJobId(collectionName, jobId);

    if (pointIds.length > 0) {
      await client.delete(collectionName, {
        points: pointIds,
      });
      console.log(`Deleted ${pointIds.length} points for job ${jobId}`);
    }
  } catch (error) {
    console.error(`Error deleting job data:`, error);
    throw error;
  }
}

export async function getQdrantVectorStore(collectionName: string) {
  if (!collectionName) {
    throw new Error('Collection name is required');
  }

  // Get existing collections to check for duplicates
  const collections = await client.getCollections();
  const existingCollectionNames = collections.collections.map(c => c.name);

  let finalCollectionName = collectionName;

  // If the collection doesn't exist, create it
  if (!existingCollectionNames.includes(collectionName)) {
    finalCollectionName = generateUniqueCollectionName(collectionName, existingCollectionNames);

    await client.createCollection(finalCollectionName, {
      vectors: { size: 1024, distance: 'Cosine' },
      on_disk_payload: true,
      hnsw_config: {
        full_scan_threshold: 10000, // Increase threshold to force indexing
      },
    });

    // optional: create metadata indexes for faster filtering
    for (const field of ['job_id', 'content_type', 'source', 'language']) {
      await client.createPayloadIndex(finalCollectionName, {
        field_name: field,
        field_schema: 'keyword',
      });
    }
  }

  // Force indexing to ensure vectors are searchable immediately
  try {
    await client.updateCollection(finalCollectionName, {
      optimizers_config: {
        indexing_threshold: 0, // Force indexing immediately
      },
      hnsw_config: {
        full_scan_threshold: 10000, // Ensure we use indexing, not full scan
      },
    });
  } catch (error) {
    console.warn(`Could not update indexing threshold for ${finalCollectionName}:`, error);
  }

  return await QdrantVectorStore.fromExistingCollection(mistralEmbedding, {
    url: QDRANT_URL,
    collectionName: finalCollectionName,
  });
}

export async function getJobCollectionName(jobId: string, domainName?: string): Promise<string> {
  const collections = await client.getCollections();
  const existingCollectionNames = collections.collections.map(c => c.name);

  console.log(`Looking for collection for job: ${jobId}, domain: ${domainName}`);
  console.log(`Available collections:`, existingCollectionNames);

  // Priority 1: Look for job-specific collection first
  const jobCollection = `job-${jobId}`;
  if (existingCollectionNames.includes(jobCollection)) {
    console.log(`Using existing job collection: ${jobCollection}`);
    return jobCollection;
  }

  // Priority 2: Look for collections containing this job ID (backwards compatibility)
  const jobBasedCollection = existingCollectionNames.find(name => name.includes(jobId));
  if (jobBasedCollection) {
    console.log(`Using existing job-based collection: ${jobBasedCollection}`);
    return jobBasedCollection;
  }

  // Priority 3: Use domain name if provided and collection exists
  if (domainName && existingCollectionNames.includes(domainName)) {
    console.log(`Using existing domain collection: ${domainName}`);
    return domainName;
  }

  // Priority 4: Create new collection name for this job/domain
  const newName = domainName ? domainName : jobCollection;
  const finalName = generateUniqueCollectionName(newName, existingCollectionNames);
  console.log(`Creating new collection: ${finalName}`);
  return finalName;
}
