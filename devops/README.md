# Development Environment

This directory contains Docker Compose configuration for running services required for local development.

## Services

### Qdrant Vector Database

Qdrant is a vector similarity search engine used for storing and querying embeddings.

- **REST API**: http://localhost:6333
- **gRPC API**: localhost:6334
- **Web UI Dashboard**: http://localhost:6333/dashboard

## Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Node.js and npm installed

### Starting the Development Environment

The development environment (Docker services) will automatically start when you run:

```bash
npm run dev
```

This will start the Docker services (Qdrant) in detached mode, then start the Next.js dev server.

Alternatively, you can start just the Docker services without the Next.js server:

```bash
npm run docker:dev:up
```

### Stopping the Development Environment

```bash
npm run docker:dev:down
```

### Viewing Logs

To view and follow logs from all services:

```bash
npm run docker:dev:logs
```

Press `Ctrl+C` to stop following logs.

### Restarting Services

```bash
npm run docker:dev:restart
```

## Configuration

Configuration is managed through environment variables in the `.env` file.

### Environment Variables

| Variable                   | Default    | Description                          |
| -------------------------- | ---------- | ------------------------------------ |
| `QDRANT_REST_PORT`         | `6333`     | Port for Qdrant REST API             |
| `QDRANT_GRPC_PORT`         | `6334`     | Port for Qdrant gRPC API             |
| `QDRANT_LOG_LEVEL`         | `INFO`     | Log level (DEBUG, INFO, WARN, ERROR) |
| `QDRANT__SERVICE__API_KEY` | (optional) | API key for authentication           |

### Customizing Configuration

1. Copy `.env.example` to `.env` if it doesn't exist:

   ```bash
   cp devops/.env.example devops/.env
   ```

2. Edit `.env` with your desired configuration

3. Restart services for changes to take effect:
   ```bash
   npm run docker:dev:restart
   ```

## Data Persistence

Qdrant data is persisted in `./data/qdrant/` directory. This directory is:

- Created automatically when services start
- Excluded from git (see `.gitignore`)
- Persists between container restarts

To reset the database, stop services and delete the data directory:

```bash
npm run docker:dev:down
rm -rf devops/data/
npm run docker:dev:up
```

## Accessing Qdrant

### Web UI

Open http://localhost:6333/dashboard in your browser to access the Qdrant web interface.

### REST API

Example curl request:

```bash
curl http://localhost:6333/collections
```

### From Your Application

Configure your application to connect to Qdrant at:

- REST: `http://localhost:6333`
- gRPC: `localhost:6334`

If you've enabled API key authentication, include the API key in your requests.

## Troubleshooting

### Port Already in Use

If ports 6333 or 6334 are already in use, you can change them in the `.env` file:

```env
QDRANT_REST_PORT=7333
QDRANT_GRPC_PORT=7334
```

### Container Won't Start

Check the logs:

```bash
npm run docker:dev:logs
```

### Reset Everything

To completely reset the development environment:

```bash
npm run docker:dev:down
rm -rf devops/data/
npm run docker:dev:up
```

## Health Checks

The Qdrant service includes health checks. You can verify the service is healthy:

```bash
cd devops && docker compose ps
```

Look for "healthy" status in the output.
