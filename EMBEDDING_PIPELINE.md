# Web Crawl Embedding Pipeline

A modular embedding pipeline for multi-domain web crawl data, storing embeddings and metadata in a single Qdrant collection (`webcrawls`), enabling filtered semantic/hybrid search via LangChain and Mistral.

## Features

- **Multi-language Support**: Optimized for Persian/Farsi content with Arabic script detection
- **Content Classification**: Rule-based content type detection (homepage, service, product, blog, etc.)
- **Text Processing**: Advanced cleaning, normalization, and repetitive content removal
- **Semantic Search**: Hybrid search with metadata filtering capabilities
- **Modular Design**: Clean separation of concerns across multiple services

## Architecture

```
/lib
├── mistral.ts              # Mistral embeddings configuration
├── qdrant.ts               # Qdrant connection and vector store setup
├── textProcessing.ts       # Simplified text cleaning, HTML entity decoding, Persian normalization
├── classifier.ts           # Rule-based content type detection
├── embedService.ts         # Chunking + embedding + Qdrant upsert
└── webcrawler.ts          # Existing web crawler (unchanged)

/api
├── webcrawls/              # Existing crawl jobs API
└── embeddings/
    ├── route.ts            # POST: embed parsed data by job
    └── search/route.ts     # GET/POST: semantic search
```

## Setup

### 1. Environment Variables

```bash
# Required
export MISTRAL_API_KEY="your-mistral-api-key"

# Optional (defaults shown)
export QDRANT_URL="http://localhost:6333"
export QDRANT_API_KEY=""  # Only if using Qdrant Cloud
```

### 2. Start Qdrant Server

```bash
# Using Docker
docker run -p 6333:6333 qdrant/qdrant

# Or use Qdrant Cloud
```

### 3. Install Dependencies

```bash
yarn install
```

## Usage

### 1. Process Web Crawl Data

After running a web crawl job, embed the parsed data:

```bash
curl -X POST http://localhost:5130/api/embeddings \
  -H "Content-Type: application/json" \
  -d '{"jobId":"bd999e05-36de-495b-a54d-96dbc035490a"}'
```

**Response:**

```json
{
  "success": true,
  "result": {
    "jobId": "bd999e05-36de-495b-a54d-96dbc035490a",
    "totalDocuments": 81,
    "totalChunks": 245,
    "successCount": 81,
    "errorCount": 0,
    "errors": [],
    "processingTime": 15420
  }
}
```

### 2. Semantic Search

#### POST Search (with filters)

```bash
curl -X POST http://localhost:5130/api/search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "طراحی سایت",
    "filters": {
      "contentType": "service",
      "language": "fa"
    },
    "limit": 5
  }'
```

#### GET Search (simple)

```bash
curl "http://localhost:5130/api/search?q=طراحی%20سایت&contentType=service&limit=5"
```

**Response:**

```json
{
  "success": true,
  "results": [
    {
      "content": "طراحی و بهینه سازی وب سایت از ابتدا تا انتها...",
      "metadata": {
        "job_id": "bd999e05-36de-495b-a54d-96dbc035490a",
        "content_type": "service",
        "source": "webgozaran.ir",
        "language": "fa",
        "url": "https://webgozaran.ir/طراحی-سایت/",
        "title": "طراحی سایت – وب گذاران",
        "chunk_index": 0,
        "total_chunks": 3
      },
      "score": 0.95
    }
  ]
}
```

### 3. Programmatic Usage

```typescript
import { embedWebCrawlData, searchSimilarContent } from '@/lib/embedService';
import { cleanForEmbedding } from '@/lib/textProcessing';
import { classifyContent } from '@/lib/classifier';

// Process text
const { cleaned, language } = cleanForEmbedding(rawText);
console.log(`Language: ${language}, Length: ${cleaned.length}`);

// Classify content
const classification = classifyContent(url, title, text);
console.log(`Type: ${classification.contentType}, Confidence: ${classification.confidence}`);

// Embed crawl data
const result = await embedWebCrawlData(jobId, records, {
  chunkSize: 1000,
  chunkOverlap: 200,
  batchSize: 32,
});

// Search similar content
const results = await searchSimilarContent(
  'طراحی سایت',
  {
    contentType: 'service',
    language: 'fa',
  },
  10
);
```

## Configuration

### Embedding Options

```typescript
interface EmbeddingOptions {
  chunkSize?: number; // Default: 1000
  chunkOverlap?: number; // Default: 200
  batchSize?: number; // Default: 32
  mistralConfig?: MistralConfig;
  qdrantConfig?: QdrantConfig;
}
```

### Text Processing

The simplified text processing pipeline includes:

- **HTML Entity Decoding**: Converts `&#8211;`, `&nbsp;`, etc. to proper characters
- **Persian Normalization**: Converts `ي` → `ی`, `ك` → `ک`, removes zero-width spaces
- **Whitespace Cleanup**: Normalizes spaces and line breaks
- **Duplicate Removal**: Removes duplicate lines (optional)
- **Language Detection**: Simple Persian vs English detection

## Content Types

The classifier detects these content types:

- `homepage` - Main landing page
- `service` - Service pages (طراحی سایت, سئو, etc.)
- `product` - Product/e-commerce pages
- `blog` - Blog posts and articles
- `contact` - Contact pages
- `about` - About us pages
- `portfolio` - Portfolio/project showcases
- `news` - News articles
- `ecommerce` - E-commerce functionality
- `directory` - Directory/listing pages
- `other` - Unclassified content

## Language Detection

Supports detection of:

- **Persian/Farsi** (`fa`) - Primary target
- **Arabic** (`ar`) - Related script
- **English** (`en`) - Fallback

## Testing

Run the test script to verify components:

```bash
npx tsx test-embedding.ts
```

This will test:

- Text processing and language detection
- Content classification
- Data availability
- Component integration

## Qdrant Collection Schema

The `webcrawls` collection stores:

- **Vectors**: 1024-dimensional Mistral embeddings
- **Distance**: Cosine similarity
- **Metadata Filters**:
  - `job_id` (keyword)
  - `content_type` (keyword)
  - `source` (keyword)
  - `language` (keyword)
  - `url`, `title`, `timestamp`, `chunk_index`, `total_chunks`

## Performance Notes

- **Chunking**: Text is split into ~1000 character chunks with 200 character overlap
- **Batch Processing**: Embeddings are processed in batches of 32
- **Persian Optimization**: Special handling for Persian text patterns and noise removal
- **Memory Efficient**: Streaming processing for large datasets

## Error Handling

The pipeline includes comprehensive error handling:

- Individual record processing failures don't stop the batch
- Detailed error reporting in API responses
- Graceful degradation for missing dependencies
- Validation of input data and environment variables
