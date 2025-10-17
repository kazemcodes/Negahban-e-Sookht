# FuelShield Infrastructure Quick Setup Guide

## Overview

This guide will help you quickly set up the FuelShield infrastructure (PostgreSQL, Redis, and S3 storage).

## Prerequisites

- Docker and Docker Compose installed
- Node.js >= 18.0.0
- npm >= 9.0.0

## Quick Start (5 minutes)

### 1. Start Infrastructure Services

```bash
# From project root
docker-compose up -d postgres redis minio
```

Wait for services to be healthy (about 30 seconds).

### 2. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env if needed (defaults work for local development)
```

### 3. Build Shared Package

```bash
cd packages/shared
npm install
npm run build
```

### 4. Initialize Infrastructure

```bash
# Run the complete setup (database + redis + storage)
npm run infra:setup
```

This will:
- ✓ Create database schema with TimescaleDB hypertables
- ✓ Set up indexes and data retention policies
- ✓ Verify Redis connectivity
- ✓ Create S3 buckets with encryption and lifecycle policies

## Verify Setup

### Check Database

```bash
npm run db:health
# Should output: Database health: OK
```

### Check Services

```bash
# Check all services are running
docker-compose ps

# Should show postgres, redis, and minio as "Up"
```

### Access Web Interfaces

- **MinIO Console**: http://localhost:9001
  - Username: `fuelshield`
  - Password: `fuelshield_dev`

- **PostgreSQL**: 
  ```bash
  psql postgresql://fuelshield:fuelshield_dev@localhost:5432/fuelshield
  ```

- **Redis**:
  ```bash
  redis-cli -h localhost -p 6379
  ```

## Individual Component Setup

If you need to set up components separately:

### Database Only

```bash
npm run db:migrate
```

### Storage Only

```bash
npm run storage:init
```

### Redis

Redis requires no initialization - just verify it's running:

```bash
docker-compose up -d redis
```

## Troubleshooting

### Services Won't Start

```bash
# Check logs
docker-compose logs postgres
docker-compose logs redis
docker-compose logs minio

# Restart services
docker-compose restart
```

### Database Connection Failed

```bash
# Verify PostgreSQL is running
docker ps | grep postgres

# Check if port 5432 is available
netstat -an | grep 5432

# Try connecting manually
psql postgresql://fuelshield:fuelshield_dev@localhost:5432/fuelshield
```

### Storage Initialization Failed

```bash
# Check MinIO is running
docker ps | grep minio

# Access MinIO console to verify
open http://localhost:9001
```

## Next Steps

After infrastructure is set up:

1. **Build all packages**:
   ```bash
   npm run build -ws
   ```

2. **Start a service** (e.g., API Gateway):
   ```bash
   npm run dev -w @fuelshield/api-gateway
   ```

3. **Run tests**:
   ```bash
   npm test -ws
   ```

## Useful Commands

```bash
# Database
npm run db:status          # Check migration status
npm run db:cleanup         # Run data retention cleanup
npm run db:rollback        # Rollback last migration

# Infrastructure
npm run infra:setup        # Full setup
npm run infra:setup -- --skip-database  # Skip database
npm run infra:setup -- --skip-redis     # Skip Redis
npm run infra:setup -- --skip-storage   # Skip storage

# Docker
docker-compose up -d       # Start all services
docker-compose down        # Stop all services
docker-compose logs -f     # Follow logs
docker-compose restart     # Restart services
```

## Configuration

### Data Retention

Edit `.env` to customize retention periods:

```bash
VEHICLE_IMAGE_RETENTION_DAYS=30
PLATE_IMAGE_RETENTION_DAYS=30
INCIDENT_METADATA_RETENTION_DAYS=365
```

### Database Pool

```bash
DB_POOL_MAX=20
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=10000
```

### Redis Cluster

For production, enable cluster mode:

```bash
REDIS_CLUSTER_MODE=true
REDIS_CLUSTER_NODES=node1:6379,node2:6379,node3:6379
```

## Production Deployment

For production deployment, see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md) for:
- Managed database services (AWS RDS, Azure PostgreSQL)
- Redis cluster configuration
- S3 bucket policies and security
- Monitoring and alerting
- Backup and recovery procedures

## Support

For detailed documentation, see:
- [INFRASTRUCTURE.md](./INFRASTRUCTURE.md) - Complete infrastructure guide
- [README.md](../../README.md) - Project overview
- [DEVELOPMENT.md](../../DEVELOPMENT.md) - Development guide
