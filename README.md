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

Open `http://localhost:5130` to use the web interface.

The web interface provides:

- **Crawler Panel**: Start/stop crawls, monitor progress in real-time, view crawled pages
- **Embedding Panel**: Process crawled data into embeddings, check processing status
- **Search Panel**: Semantic search across processed content with filtering options

## Environment Variables

```bash
# Required
MISTRAL_API_KEY=your_mistral_api_key
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=your_qdrant_api_key  # optional for Qdrant Cloud

# Optional
CRAWLER_UA=Custom User Agent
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
  "limit": 10
}
```

**Simple Search**

```bash
GET /api/search?q=web+design&jobId=your-job-id&limit=10
```

## Data Structure

```
data/
├── jobs/{jobId}.json                    # Job metadata and status
├── raw/{domain}/{hash}.html             # Raw HTML files
├── parsed/{domain}/{jobId}.jsonl        # Processed content chunks
└── embedding-status/{jobId}.json        # Embedding processing status
```

## Architecture

- **`lib/webcrawler.ts`**: BFS crawler with axios + cheerio
- **`lib/embedService.ts`**: Complete embedding pipeline with chunking and Qdrant integration
- **`lib/classifier.ts`**: Rule-based content type classification
- **`lib/textProcessing.ts`**: Advanced text cleaning and Persian language detection
- **`lib/mistral.ts`**: Mistral AI embeddings client
- **`lib/qdrant.ts`**: Qdrant vector store client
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

## Setup Qdrant

This project uses Qdrant Cloud. The system automatically handles collection setup:

### **Collection Auto-Creation Protocol**

- **Collection Check**: On first use, checks if `webcrawls` collection exists
- **Auto-Create**: If not found, automatically creates collection with:
  - Vector size: 1024 dimensions (Mistral embeddings)
  - Distance metric: Cosine similarity
  - On-disk payload storage for efficiency
- **Index Creation**: Automatically creates metadata indexes for fast filtering:
  - `job_id` (keyword)
  - `content_type` (keyword)
  - `source` (keyword)
  - `language` (keyword)

### **No Manual Setup Required**

The system handles all collection management automatically - no manual Qdrant configuration needed.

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
