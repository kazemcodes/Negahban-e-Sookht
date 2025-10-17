# FuelShield

FuelShield is a cross-platform system designed to detect and prevent illegal petrol smuggling at fuel stations through automated license plate recognition (ANPR), behavioral analysis, and real-time alerting.

## Project Structure

This is a monorepo containing all FuelShield packages:

```
fuelshield/
├── packages/
│   ├── shared/              # Shared types and utilities
│   ├── api-gateway/         # API Gateway service
│   ├── blacklist-service/   # Blacklist management service
│   ├── incident-service/    # Incident management service
│   ├── analytics-service/   # Analytics and reporting service
│   ├── notification-service/# Notification delivery service
│   ├── user-service/        # User authentication service
│   ├── edge/                # Edge processing node
│   ├── mobile/              # React Native mobile app
│   └── web/                 # React web dashboard
├── docker-compose.yml       # Local development environment
└── package.json             # Root package configuration
```

## Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- Docker and Docker Compose (for local development)

## Getting Started

### Install Dependencies

```bash
npm install
```

### Development

Start local infrastructure (PostgreSQL, Redis, MinIO):

```bash
docker-compose up -d postgres redis minio
```

### Build

Build all packages:

```bash
npm run build -ws
```

### Linting and Formatting

```bash
# Run ESLint
npm run lint

# Fix linting issues
npm run lint:fix

# Format code with Prettier
npm run format

# Check formatting
npm run format:check
```

### Type Checking

```bash
npm run type-check
```

## Package Development

Each package can be developed independently:

```bash
# Build a specific package
npm run build -w @fuelshield/shared

# Run a service in development mode
npm run dev -w @fuelshield/api-gateway
```

## Docker

Build and run services with Docker Compose:

```bash
# Start all services
docker-compose up

# Start specific service
docker-compose up api-gateway

# Build images
docker-compose build
```

## Architecture

- **Edge Layer**: Local ANPR processing at fuel stations
- **Cloud Layer**: Microservices for centralized management
- **Client Layer**: Mobile app and web dashboard

See the [design document](.kiro/specs/fuelshield/design.md) for detailed architecture information.

## License

Proprietary
