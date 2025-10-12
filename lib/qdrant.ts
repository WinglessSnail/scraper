import { QdrantClient } from '@qdrant/js-client-rest';
import { QdrantVectorStore } from '@langchain/qdrant';
import { mistralEmbedding } from './mistral';

const QDRANT_URL = process.env.QDRANT_URL!;
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;
const COLLECTION_NAME = 'webcrawls';

const client = new QdrantClient({
  url: QDRANT_URL,
  apiKey: QDRANT_API_KEY,
});

export async function getQdrantVectorStore() {
  try {
    await client.getCollection(COLLECTION_NAME);
  } catch {
    await client.createCollection(COLLECTION_NAME, {
      vectors: { size: 1024, distance: 'Cosine' },
      on_disk_payload: true,
    });

    // optional: create metadata indexes for faster filtering
    for (const field of ['job_id', 'content_type', 'source', 'language']) {
      await client.createPayloadIndex(COLLECTION_NAME, {
        field_name: field,
        field_schema: 'keyword',
      });
    }
  }

  return await QdrantVectorStore.fromExistingCollection(mistralEmbedding, {
    url: QDRANT_URL,
    apiKey: QDRANT_API_KEY,
    collectionName: COLLECTION_NAME,
  });
}
