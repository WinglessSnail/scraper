# Web Scraper & RAG Pipeline

A comprehensive web crawling and semantic search platform with a modern web interface. Features BFS web crawling, intelligent content processing, Mistral AI embeddings, and Qdrant vector search with real-time monitoring and search capabilities.

## Features

- **Web Crawling**: BFS crawl from seed URLs with domain restriction and real-time progress monitoring
- **Content Processing**: Advanced text cleaning, Persian/Farsi language detection, and intelligent content classification
- **Embeddings**: Mistral AI embeddings with automatic chunking and batch processing
- **Vector Search**: Qdrant-based semantic search with metadata filtering and hybrid search
- **Web Interface**: Modern React UI with real-time crawl monitoring and search functionality
- **Multi-language Support**: Optimized for Persian/Farsi content with Arabic script detection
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

**Process Crawled Data**

```bash
POST /api/embeddings
{ "jobId": "your-job-id" }
```

**Check Processing Status**

```bash
GET /api/embeddings?jobId=your-job-id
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

This project uses Qdrant Cloud. The system automatically creates the `webcrawls` collection with proper indexing on first use.

## Language Support

Optimized for Persian/Farsi content with:

- Arabic script detection and normalization
- Persian character normalization (ي → ی, ك → ک)
- Zero-width space removal
- HTML entity decoding
- Duplicate content removal

## Performance Features

- **Real-time Monitoring**: Live crawl progress with auto-scrolling page list
- **Batch Processing**: Embeddings processed in configurable batches (default: 32)
- **Chunking**: Text split into ~1000 character chunks with 200 character overlap
- **Memory Efficient**: Streaming processing for large datasets
- **Error Handling**: Comprehensive error reporting and graceful degradation
