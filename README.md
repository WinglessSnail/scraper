# Web Scraper & RAG Pipeline

A comprehensive web crawling and semantic search platform with a modern web interface. Features BFS web crawling, intelligent content processing, Mistral AI embeddings, and Qdrant vector search with real-time monitoring and search capabilities.

## Features

- **Web Crawling**: BFS crawl from seed URLs with domain restriction and real-time progress monitoring
- **Content Processing**: Advanced text cleaning, Persian/Farsi language detection, and intelligent content classification
- **Embeddings**: Mistral AI embeddings with automatic chunking and batch processing
- **Vector Search**: Qdrant-based semantic search with metadata filtering and hybrid search
- **Web Interface**: Modern React UI with real-time crawl monitoring and search functionality
- **Multi-language Support**: Optimized for Persian/Farsi content
- **REST APIs**: Clean endpoints for all operations with comprehensive error handling

## Quick Start

```bash
yarn install
yarn dev
```

Open `http://localhost:5170` to use the web interface.

The web interface provides:

- **Crawler Panel**: Start/stop crawls, monitor progress in real-time, view crawled pages
- **Embedding Panel**: Process crawled data into embeddings, check processing status, and perform semantic search

## Environment Variables

Create a `.env.local` file in the project root with:

```bash
# Required
MISTRAL_API_KEY=your_mistral_api_key
QDRANT_URL=http://localhost:6333

# Optional
CRAWLER_UA=Custom User Agent
QDRANT_REST_PORT=6333
QDRANT_GRPC_PORT=6334
QDRANT_LOG_LEVEL=INFO
```

## API Endpoints

### Web Crawling

**Start Crawl Job**

```bash
POST /api/webcrawls
{
  "seeds": ["https://example.com"],
  "maxPages": 100,
  "maxDepth": 3
}
```

**Get Job Status**

```bash
GET /api/webcrawls/{jobId}?limit=50
```

**Stop Job**

```bash
POST /api/webcrawls/{jobId}
{ "action": "stop" }
```

### Embeddings

**Process Crawled Data (Background Job)**

```bash
POST /api/embeddings
{ "jobId": "your-job-id" }
```

**Check Processing Status**

```bash
# Full status check (includes record counts, domains, etc.)
GET /api/embeddings?jobId=your-job-id

# Status-only check (returns only embeddingStatus for service-to-service communication)
GET /api/embeddings?jobId=your-job-id&statusOnly=true
```

**Cancel Processing Job**

```bash
POST /api/embeddings/{jobId}/cancel
```

### Search

**Semantic Search**

```bash
POST /api/search
{
  "query": "web design services",
  "filters": { "job_id": "your-job-id" },
  "jobId": "your-job-id",
  "domainName": "example-com",
  "limit": 10
}
```

**Simple Search**

```bash
GET /api/search?q=web+design&jobId=your-job-id&domainName=example-com&limit=10
```

**Search Parameters**:

- `jobId` or `domainName` (required): Either specify the job ID or domain name for collection targeting
- `filters`: Additional metadata filters (content_type, language, source)
- `limit`: Maximum results to return (default: 10, max: 50)

## Data Structure

```
data/
├── jobs/{jobId}.json                    # Job metadata and status
├── raw/{jobFolderName}/{hash}.html       # Raw HTML files (unique folder per job)
├── parsed/{jobFolderName}/{jobId}.jsonl # Processed content chunks (unique folder per job)
└── embedding-status/{jobId}.json         # Embedding processing status
```

**Job Folder Naming**: Each crawl job gets a unique folder name based on the domain of the first seed URL. If a folder with that name already exists, a number is appended (e.g., `example-com`, `example-com-1`, `example-com-2`).

**Qdrant Collections**: Each embedding job creates its own Qdrant collection named after the domain (e.g., `example-com`, `example-com-1`, `example-com-2`). If a collection with that name already exists, a number is appended.

## Architecture

- **`lib/webcrawler.ts`**: BFS crawler with axios + cheerio
- **`lib/embedService.ts`**: Complete embedding pipeline with chunking and Qdrant integration
- **`lib/classifier.ts`**: Rule-based content type classification
- **`lib/textProcessing.ts`**: Advanced text cleaning and Persian language detection
- **`lib/mistral.ts`**: Mistral AI embeddings client
- **`lib/qdrant.ts`**: Qdrant vector store client
- **`lib/utils.ts`**: Utility functions for unique folder/collection naming
- **`app/components/CrawlerPanel.tsx`**: Real-time crawl monitoring UI
- **`app/components/EmbeddingPanel.tsx`**: Embedding processing and search UI

## Content Types

The system automatically classifies content into:

- `homepage` - Main landing pages
- `service` - Service pages (خدمات, طراحی سایت, سئو)
- `product` - Product/e-commerce pages
- `blog` - Articles and news
- `contact` - Contact information pages
- `about` - About us pages
- `portfolio` - Portfolio/project showcases
- `news` - News articles
- `ecommerce` - E-commerce functionality
- `directory` - Directory/listing pages
- `other` - Everything else

## Development Environment

This project uses Docker Compose for local development with Qdrant vector database.

### Docker Services

The development environment includes:

- **Qdrant Vector Database**
  - REST API: http://localhost:6333
  - gRPC API: localhost:6334
  - Web UI Dashboard: http://localhost:6333/dashboard

### Docker Commands

```bash
# Start development environment (Docker + Next.js)
yarn dev

# Docker services only
yarn docker:dev:up

# Stop services
yarn docker:dev:down

# View logs
yarn docker:dev:logs

# Restart services
yarn docker:dev:restart
```

### Data Persistence

Qdrant data is persisted in `devops/data/qdrant/` directory. To reset the database:

```bash
yarn docker:dev:down
rm -rf devops/data/
yarn docker:dev:up
```

## Setup Qdrant

The system automatically handles collection setup with job-specific collections:

### **Collection Auto-Creation Protocol**

- **Job-Specific Collections**: Each embedding job creates its own collection named after the domain (e.g., `example-com`, `example-com-1`)
- **Collection Check**: On first use, checks if the domain-specific collection exists
- **Auto-Create**: If not found, automatically creates collection with:
  - Vector size: 1024 dimensions (Mistral embeddings)
  - Distance metric: Cosine similarity
  - On-disk payload storage for efficiency
- **Index Creation**: Automatically creates metadata indexes for fast filtering:
  - `job_id` (keyword)
  - `content_type` (keyword)
  - `source` (keyword)
  - `language` (keyword)
- **Unique Naming**: If a collection name already exists, a number is appended (e.g., `example-com`, `example-com-1`)

### **No Manual Setup Required**

The system handles all collection management automatically - no manual Qdrant configuration needed. Each job's embeddings are stored in separate collections for better organization and isolation.

## Language Support

Optimized for Persian/Farsi content with:

- Arabic script detection and normalization
- Persian character normalization (ي → ی, ك → ک)
- Zero-width space removal
- HTML entity decoding
- Duplicate content removal

## Background Job Processing

The embedding processing runs as background jobs with advanced features:

### **Progress Tracking**

- Real-time progress updates every 5 documents processed
- Visual progress bar showing completion percentage
- Auto-refresh status every 3 seconds during processing

### **Job Cancellation**

- Cancel long-running embedding jobs at any time
- Graceful cancellation with proper cleanup
- Status updates to show cancellation state

### **Enhanced Status Monitoring**

- Detailed job status: `not_started`, `in_progress`, `completed`, `failed`, `cancelled`
- Progress information: current/total documents and percentage
- Error reporting with specific failure details
- Processing time and performance metrics

### **Status File Structure**

```json
{
  "status": "in_progress",
  "startedAt": "2024-01-01T00:00:00Z",
  "totalRecords": 100,
  "domains": ["example.com"],
  "cancelled": false,
  "progress": { "current": 45, "total": 100, "percentage": 45 }
}
```

## Performance Features

- **Real-time Monitoring**: Live crawl progress with auto-scrolling page list
- **Background Processing**: Non-blocking embedding jobs with progress tracking
- **Batch Processing**: Embeddings processed in configurable batches (default: 10)
- **Rate Limiting**: Built-in delays and retry logic for API limits
- **Chunking**: Text split into ~1000 character chunks with 200 character overlap
- **Memory Efficient**: Streaming processing for large datasets
- **Error Handling**: Comprehensive error reporting and graceful degradation

## Troubleshooting

### Port Already in Use

If ports 6333 or 6334 are already in use, you can change them in your `.env.local` file:

```env
QDRANT_REST_PORT=7333
QDRANT_GRPC_PORT=7334
```

### Container Won't Start

Check the logs:

```bash
yarn docker:dev:logs
```

### Reset Everything

To completely reset the development environment:

```bash
yarn docker:dev:down
rm -rf devops/data/
yarn docker:dev:up
```

### Health Checks

The Qdrant service includes health checks. You can verify the service is healthy:

```bash
cd devops && docker compose ps
```

Look for "healthy" status in the output.
