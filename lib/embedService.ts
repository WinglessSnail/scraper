// embedder.ts
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { Document } from '@langchain/core/documents';
import { cleanForEmbedding } from './textProcessing';
import { classifyContent } from './classifier';
import { getQdrantVectorStore } from './qdrant';

export async function embedWebCrawlData(jobId: string, pages: any[]) {
  const start = Date.now();
  const vectorStore = await getQdrantVectorStore();

  let totalChunks = 0;
  const errors: string[] = [];

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
    separators: ['\n\n', '\n', '. ', '؟ ', ' '],
  });

  const docs: Document[] = [];

  for (const page of pages) {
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
  } catch (err) {
    errors.push(`Error saving to Qdrant: ${err}`);
  }

  return {
    jobId,
    totalPages: pages.length,
    totalChunks,
    errors,
    processingTimeMs: Date.now() - start,
  };
}

export async function searchSimilarContent(query: string, filters: any = {}, limit = 10) {
  const vectorStore = await getQdrantVectorStore();
  return await vectorStore.similaritySearch(query, limit, filters);
}
