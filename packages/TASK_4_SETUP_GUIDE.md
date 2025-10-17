# Task 4 Setup Guide

Quick setup guide for the API Gateway and User Service.

## Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL 14+ with TimescaleDB extension
- Running FuelShield database (from Task 3)

## Step 1: Database Migration

Run the User Service migration to add session and backup code tables:

```bash
# Connect to your database
psql -U postgres -d fuelshield

# Run the migration
\i packages/user-service/src/migrations/001_add_sessions_table.sql

# Verify tables were created
\dt user_sessions
\dt user_backup_codes
```

## Step 2: Install Dependencies

### API Gateway

```bash
cd packages/api-gateway
npm install
```

### User Service

```bash
cd packages/user-service
npm install
```

## Step 3: Configure Environment

### API Gateway

```bash
cd packages/api-gateway
cp .env.example .env
```

Edit `.env`:
```env
API_GATEWAY_PORT=3000
NODE_ENV=development
TLS_ENABLED=false
USER_SERVICE_URL=http://localhost:3001
BLACKLIST_SERVICE_URL=http://localhost:3002
INCIDENT_SERVICE_URL=http://localhost:3003
ANALYTICS_SERVICE_URL=http://localhost:3004
NOTIFICATION_SERVICE_URL=http://localhost:3005
JWT_SECRET=your-secret-key-change-in-production
```

### User Service

```bash
cd packages/user-service
cp .env.example .env
```

Edit `.env`:
```env
USER_SERVICE_PORT=3001
NODE_ENV=development
DB_HOST=localhost
DB_PORT=5432
DB_NAME=fuelshield
DB_USER=postgres
DB_PASSWORD=your-password
JWT_ACCESS_SECRET=access-secret-change-in-production
JWT_REFRESH_SECRET=refresh-secret-change-in-production
```

## Step 4: Start Services

### Terminal 1 - User Service

```bash
cd packages/user-service
npm run dev
```

You should see:
```
🔐 FuelShield User Service listening on port 3001
   Environment: development
   Database: localhost:5432/fuelshield
```

### Terminal 2 - API Gateway

```bash
cd packages/api-gateway
npm run dev
```

You should see:
```
🌐 FuelShield API Gateway (HTTP) listening on port 3000
   Environment: development
   TLS: Disabled (Enable with TLS_ENABLED=true)
```

## Step 5: Test the Implementation

### Health Check

```bash
# API Gateway health
curl http://localhost:3000/health

# User Service health
curl http://localhost:3001/health
```

### Register a User

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testmanager",
    "email": "manager@fuelshield.local",
    "password": "SecurePass123!",
    "role": "MANAGER",
    "stationIds": []
  }'
```

Expected response:
```json
{
  "message": "User created successfully",
  "user": {
    "id": "uuid",
    "username": "testmanager",
    "email": "manager@fuelshield.local",
    "role": "MANAGER",
    "stationIds": []
  }
}
```

### Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testmanager",
    "password": "SecurePass123!"
  }'
```

Expected response:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "username": "testmanager",
    "email": "manager@fuelshield.local",
    "role": "MANAGER",
    "stationIds": [],
    "twoFactorEnabled": false
  }
}
```

### Test Authenticated Request

Save the access token from login, then:

```bash
export ACCESS_TOKEN="your-access-token-here"

curl http://localhost:3000/api/v1/users \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### Test 2FA Setup (Optional)

```bash
# Get user ID from login response
export USER_ID="your-user-id-here"

# Setup 2FA
curl -X POST http://localhost:3000/api/v1/users/$USER_ID/setup-2fa \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

This will return a QR code and backup codes. Scan the QR code with Google Authenticator or Authy.

### Test Rate Limiting

```bash
# Make 60+ requests quickly to trigger rate limit
for i in {1..60}; do
  curl http://localhost:3000/health
done
```

You should see a 429 response after hitting the limit.

## Step 6: Enable TLS (Optional)

### Generate Self-Signed Certificate (Development Only)

```bash
cd packages/api-gateway
mkdir -p certs
openssl req -x509 -newkey rsa:4096 \
  -keyout certs/server.key \
  -out certs/server.crt \
  -days 365 -nodes \
  -subj "/CN=localhost"
```

### Update Configuration

Edit `packages/api-gateway/.env`:
```env
TLS_ENABLED=true
TLS_CERT_PATH=./certs/server.crt
TLS_KEY_PATH=./certs/server.key
```

### Restart API Gateway

```bash
cd packages/api-gateway
npm run dev
```

You should see:
```
🔒 FuelShield API Gateway (HTTPS) listening on port 3000
   Environment: development
   TLS: Enabled (TLS 1.3)
```

### Test HTTPS

```bash
curl -k https://localhost:3000/health
```

Note: `-k` flag skips certificate verification for self-signed certs.

## Troubleshooting

### Database Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solution**: Ensure PostgreSQL is running and credentials in `.env` are correct.

### Port Already in Use

```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solution**: Change the port in `.env` or kill the process using the port:
```bash
# Find process
lsof -i :3000

# Kill process
kill -9 <PID>
```

### JWT Verification Failed

```
{"error":"Unauthorized","message":"Invalid or expired token"}
```

**Solution**: Ensure JWT secrets match between API Gateway and User Service.

### 2FA Token Invalid

```
{"error":"Invalid token","message":"The provided token is invalid"}
```

**Solution**: 
- Ensure your device clock is synchronized
- Check that you're using the correct secret
- Token expires after 30 seconds

## Production Deployment

### Security Checklist

- [ ] Change all default secrets and passwords
- [ ] Use strong, random JWT secrets (32+ characters)
- [ ] Enable TLS with valid certificates (Let's Encrypt)
- [ ] Configure appropriate rate limits for your traffic
- [ ] Set up database connection pooling
- [ ] Enable database SSL connections
- [ ] Configure CORS for your frontend domains
- [ ] Set up monitoring and logging
- [ ] Enable 2FA for all Regional Admin and Law Enforcement users
- [ ] Regular security audits and dependency updates

### Environment Variables

Production `.env` should have:
```env
NODE_ENV=production
TLS_ENABLED=true
JWT_ACCESS_SECRET=<strong-random-secret>
JWT_REFRESH_SECRET=<different-strong-random-secret>
DB_PASSWORD=<secure-database-password>
CORS_ORIGIN=https://your-frontend-domain.com
```

### Docker Deployment

```bash
# Build images
docker build -t fuelshield/api-gateway:latest packages/api-gateway
docker build -t fuelshield/user-service:latest packages/user-service

# Run with docker-compose
docker-compose up -d api-gateway user-service
```

## Next Steps

1. Implement other microservices (Blacklist, Incident, Analytics, Notification)
2. Set up WebSocket support for real-time features
3. Implement audit logging for all authentication events
4. Add monitoring and alerting
5. Set up CI/CD pipeline
6. Configure production database with replication
7. Implement API documentation (Swagger/OpenAPI)

## Support

For issues or questions:
- Check the implementation documentation: `packages/TASK_4_IMPLEMENTATION.md`
- Review API Gateway README: `packages/api-gateway/README.md`
- Review User Service README: `packages/user-service/README.md`
