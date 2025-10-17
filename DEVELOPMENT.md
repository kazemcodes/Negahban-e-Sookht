# FuelShield Development Guide

## Project Setup

### Initial Setup

1. Clone the repository
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start development infrastructure:
   ```bash
   make dev-infra
   # or
   docker-compose up -d postgres redis minio
   ```

## Monorepo Structure

This project uses npm workspaces for monorepo management. All packages are located in the `packages/` directory:

- **shared**: Common types, interfaces, and utilities
- **api-gateway**: API Gateway service
- **blacklist-service**: Blacklist management
- **incident-service**: Incident tracking and management
- **analytics-service**: Analytics and reporting
- **notification-service**: Multi-channel notifications
- **user-service**: Authentication and authorization
- **edge**: Edge processing node for ANPR
- **mobile**: React Native mobile application
- **web**: React web dashboard

## Development Workflow

### Working on a Package

```bash
# Navigate to package directory
cd packages/shared

# Or use workspace commands from root
npm run build -w @fuelshield/shared
npm run dev -w @fuelshield/api-gateway
```

### Building

```bash
# Build all packages
npm run build -ws

# Build specific package
npm run build -w @fuelshield/shared
```

### Code Quality

```bash
# Lint all code
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Check formatting
npm run format:check

# Type check
npm run type-check
```

## Docker Development

### Local Services

The `docker-compose.yml` provides:
- PostgreSQL with TimescaleDB extension
- Redis for caching and pub/sub
- MinIO for S3-compatible object storage

```bash
# Start all infrastructure
make docker-up

# Stop all services
make docker-down

# View logs
make docker-logs

# Start only infrastructure (no app services)
make dev-infra
```

### Building Images

```bash
# Build all Docker images
make docker-build

# Build specific service
docker-compose build api-gateway
```

## TypeScript Configuration

The project uses strict TypeScript configuration:
- Strict mode enabled
- No implicit any
- Strict null checks
- Unused locals/parameters detection

Each package extends the root `tsconfig.json` with package-specific settings.

## Adding Dependencies

```bash
# Add to root (dev dependencies)
npm install -D <package>

# Add to specific workspace
npm install <package> -w @fuelshield/shared

# Add shared package to another package
# Already configured in package.json dependencies
```

## Code Style

- ESLint for linting with TypeScript support
- Prettier for code formatting
- Import ordering enforced
- Consistent naming conventions

## Testing

Testing infrastructure will be added in subsequent tasks. The project will use:
- Jest for unit tests
- Supertest for API integration tests
- Playwright/Cypress for E2E tests

## Environment Variables

Copy `.env.example` to `.env` and configure:
- Database connection
- Redis connection
- S3/MinIO credentials
- JWT secrets
- External service API keys

## Common Commands

```bash
make help           # Show all available commands
make install        # Install dependencies
make build          # Build all packages
make clean          # Clean build artifacts
make lint           # Run linter
make format         # Format code
make docker-up      # Start Docker services
make dev-infra      # Start infrastructure only
```

## Package Dependencies

Packages can depend on each other using workspace references:

```json
{
  "dependencies": {
    "@fuelshield/shared": "^1.0.0"
  }
}
```

The shared package should be built first before building dependent packages.

## Next Steps

1. Implement shared types and interfaces (Task 2)
2. Set up cloud infrastructure (Task 3)
3. Implement API Gateway and authentication (Task 4)
4. Continue with service implementations

See `.kiro/specs/fuelshield/tasks.md` for the complete implementation plan.
