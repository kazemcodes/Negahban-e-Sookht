# API Gateway Quick Start Guide

## Prerequisites
- Node.js 18+ installed
- npm or yarn package manager

## Installation

```bash
cd packages/api-gateway
npm install
```

## Configuration

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` with your configuration:
```env
API_GATEWAY_PORT=3000
NODE_ENV=development

# For TLS support (optional in development)
TLS_ENABLED=false

# Service URLs (update when services are running)
USER_SERVICE_URL=http://localhost:3001
BLACKLIST_SERVICE_URL=http://localhost:3002
INCIDENT_SERVICE_URL=http://localhost:3003
ANALYTICS_SERVICE_URL=http://localhost:3004
NOTIFICATION_SERVICE_URL=http://localhost:3005
```

## Running

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
# Build
npm run build

# Run
npm start
```

## Testing

### Health Check
```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "version": "1.0.0"
}
```

### Rate Limiting Test
```bash
# Send multiple requests to test rate limiting
for i in {1..51}; do
  curl -s http://localhost:3000/health | jq .
done
```

After 50 requests, you should see:
```json
{
  "error": "Too many requests",
  "message": "IP rate limit exceeded. Please try again later.",
  "retryAfter": 60
}
```

## Enabling TLS (Optional)

### 1. Generate Self-Signed Certificate (Development Only)
```bash
mkdir -p certs
openssl req -x509 -newkey rsa:4096 \
  -keyout certs/server.key \
  -out certs/server.crt \
  -days 365 -nodes \
  -subj "/C=US/ST=State/L=City/O=FuelShield/CN=localhost"
```

### 2. Update .env
```env
TLS_ENABLED=true
TLS_CERT_PATH=./certs/server.crt
TLS_KEY_PATH=./certs/server.key
```

### 3. Test HTTPS
```bash
curl -k https://localhost:3000/health
```

**Note**: The `-k` flag bypasses certificate verification for self-signed certificates.

## Docker

### Build Image
```bash
# From project root
docker build -t fuelshield-api-gateway -f packages/api-gateway/Dockerfile .
```

### Run Container
```bash
docker run -p 3000:3000 \
  -e USER_SERVICE_URL=http://user-service:3001 \
  -e BLACKLIST_SERVICE_URL=http://blacklist-service:3002 \
  fuelshield-api-gateway
```

### Using Docker Compose
```bash
# From project root
docker-compose up api-gateway
```

## Troubleshooting

### Port Already in Use
```bash
# Find process using port 3000
lsof -i :3000  # macOS/Linux
netstat -ano | findstr :3000  # Windows

# Kill the process or change API_GATEWAY_PORT in .env
```

### TLS Certificate Errors
```bash
# Verify certificate files exist
ls -la certs/

# Check certificate validity
openssl x509 -in certs/server.crt -text -noout

# Disable TLS for development
TLS_ENABLED=false
```

### Service Connection Errors
- Ensure backend services are running on configured ports
- Check service URLs in `.env`
- Verify network connectivity between services

## Next Steps

1. Start backend microservices (User, Blacklist, Incident, etc.)
2. Configure authentication with User Service
3. Test API endpoints with authentication tokens
4. Review logs for any errors or warnings

## API Documentation

See [README.md](./README.md) for complete API documentation and route details.
