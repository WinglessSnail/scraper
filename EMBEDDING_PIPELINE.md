# Web Crawl Embedding Pipeline

A modular embedding pipeline for multi-domain web crawl data, storing embeddings and metadata in domain-specific Qdrant collections, enabling filtered semantic/hybrid search via LangChain and Mistral.

## Features

- **Multi-language Support**: Optimized for Persian/Farsi content with Arabic script detection
- **Content Classification**: Rule-based content type detection (homepage, service, product, blog, etc.)
- **Text Processing**: Advanced cleaning, normalization, and repetitive content removal
- **Semantic Search**: Hybrid search with metadata filtering capabilities
- **Domain-Specific Collections**: Each crawl job creates its own Qdrant collection named after the domain
- **Unique Folder Management**: Each job gets its own data folders with auto-incremented naming
- **Modular Design**: Clean separation of concerns across multiple services

## Architecture

```
/lib
├── mistral.ts              # Mistral embeddings configuration
├── qdrant.ts               # Qdrant connection and domain-specific collection setup
├── textProcessing.ts       # Simplified text cleaning, HTML entity decoding, Persian normalization
├── classifier.ts           # Rule-based content type detection
├── embedService.ts         # Chunking + embedding + Qdrant upsert
├── utils.ts               # Utility functions for unique folder/collection naming
└── webcrawler.ts          # BFS crawler with unique folder management

/api
├── webcrawls/              # Existing crawl jobs API
└── embeddings/
    ├── route.ts            # POST: embed parsed data by job
    └── search/route.ts     # GET/POST: semantic search
```

## Data Structure & Collection Management

### Folder Organization

Each crawl job creates unique folders based on the domain:

```
data/
├── jobs/{jobId}.json                    # Job metadata and status
├── raw/{jobFolderName}/{hash}.html       # Raw HTML files (unique folder per job)
├── parsed/{jobFolderName}/{jobId}.jsonl # Processed content chunks (unique folder per job)
└── embedding-status/{jobId}.json         # Embedding processing status
```

**Folder Naming**: `example-com`, `example-com-1`, `example-com-2` (auto-incremented)

### Collection Management

Each embedding job creates its own Qdrant collection:

- **Collection Names**: Domain-based (e.g., `example-com`, `webgozaran-ir`)
- **Auto-Increment**: If name exists, append number (`example-com-1`, `example-com-2`)
- **Isolation**: Each job's embeddings are completely separate
- **Easy Identification**: Collection names clearly show which domain they belong to

## Setup

### 1. Environment Variables

```bash
# Required
export MISTRAL_API_KEY="your-mistral-api-key"

# Optional (defaults shown)
export QDRANT_URL="http://localhost:6333"
```

### 2. Start Qdrant Server

```bash
# Using Docker Compose (recommended)
yarn docker:dev:up

# Or manually with Docker
docker run -p 6333:6333 qdrant/qdrant
```

### 3. Install Dependencies

```bash
yarn install
```

## Usage

### 1. Process Web Crawl Data

After running a web crawl job, embed the parsed data:

```bash
curl -X POST http://localhost:5170/api/embeddings \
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

#### POST Search (with filters and domain)

```bash
curl -X POST http://localhost:5170/api/search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "طراحی سایت",
    "filters": {
      "contentType": "service",
      "language": "fa"
    },
    "jobId": "your-job-id",
    "domainName": "example-com",
    "limit": 5
  }'
```

#### GET Search (simple with domain)

```bash
curl "http://localhost:5170/api/search?q=طراحی%20سایت&contentType=service&jobId=your-job-id&domainName=example-com&limit=5"
```

**Search Parameters**:

- `jobId` or `domainName` (required): Either specify the job ID or domain name for collection targeting
- `filters`: Additional metadata filters (content_type, language, source)
- `limit`: Maximum results to return (default: 10, max: 50)

**Error Handling**: The search API returns available collections when there are errors, helping with debugging collection issues.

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
  10,
  jobId, // Optional: specify job ID for domain-specific collection
  'example-com' // Optional: specify domain name
);
```

## Utility Functions

The `lib/utils.ts` module provides essential utilities for managing unique naming:

### Unique Folder/Collection Naming

```typescript
import {
  generateUniqueFolderName,
  generateUniqueCollectionName,
  extractDomainName,
} from '@/lib/utils';

// Generate unique folder name for job data
const folderName = generateUniqueFolderName('example-com', './data/raw');
// Returns: 'example-com', 'example-com-1', 'example-com-2', etc.

// Generate unique collection name for Qdrant
const collectionName = generateUniqueCollectionName('example-com', existingCollections);
// Returns: 'example-com', 'example-com-1', 'example-com-2', etc.

// Extract domain from URL
const domain = extractDomainName('https://www.example.com/page');
// Returns: 'example.com'
```

### Features

- **Auto-incrementing**: Automatically appends numbers when names conflict
- **Sanitization**: Converts names to filesystem/Qdrant-safe formats
- **Domain extraction**: Clean domain extraction from URLs
- **Length limiting**: Prevents overly long names (50 char limit)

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

Each domain gets its own collection (e.g., `example-com`, `webgozaran-ir`) that stores:

- **Vectors**: 1024-dimensional Mistral embeddings
- **Distance**: Cosine similarity
- **Collection Naming**: Domain-based (e.g., `example-com`, `example-com-1`)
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
