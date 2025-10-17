# FuelShield API Gateway

API Gateway for FuelShield cloud services with routing, authentication, rate limiting, and TLS support.

## Features

- **Service Routing**: Routes requests to appropriate microservices
- **Rate Limiting**: Per-user and per-IP rate limiting (Requirement 13.1)
- **TLS 1.3 Support**: Secure communication with TLS 1.3 termination (Requirement 13.1)
- **Authentication**: JWT-based authentication middleware
- **Authorization**: Role-based access control
- **Security Headers**: Helmet.js for security best practices
- **CORS**: Configurable cross-origin resource sharing

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

### TLS Setup

To enable TLS 1.3:

1. Generate or obtain SSL certificates:
```bash
mkdir -p certs
# Self-signed certificate for development (DO NOT use in production)
openssl req -x509 -newkey rsa:4096 -keyout certs/server.key -out certs/server.crt -days 365 -nodes
```

2. Update `.env`:
```
TLS_ENABLED=true
TLS_CERT_PATH=./certs/server.crt
TLS_KEY_PATH=./certs/server.key
```

## Rate Limiting

The gateway implements multiple rate limiting strategies:

- **IP-based**: 50 requests per minute per IP address
- **User-based**: 100 requests per minute per authenticated user
- **Auth endpoints**: 5 attempts per 15 minutes for login/registration

Configure in `.env`:
```
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_MAX_PER_IP=50
```

## Routes

### Public Routes
- `GET /health` - Health check endpoint

### Authentication Routes (Rate Limited)
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - User logout

### Protected Routes (Authenticated)
- `/api/v1/users/*` - User management (Manager, Regional Admin)
- `/api/v1/blacklist/*` - Blacklist management (Manager, Regional Admin, Law Enforcement)
- `/api/v1/incidents/*` - Incident management (All authenticated users)
- `/api/v1/analytics/*` - Analytics and reports (Manager, Regional Admin, Law Enforcement)
- `/api/v1/notifications/*` - Notification management (All authenticated users)

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build

# Run production build
npm start
```

## Architecture

The API Gateway acts as a reverse proxy, routing requests to backend microservices:

```
Client → API Gateway → [User Service]
                    → [Blacklist Service]
                    → [Incident Service]
                    → [Analytics Service]
                    → [Notification Service]
```

## Security

- **Helmet.js**: Sets security-related HTTP headers
- **CORS**: Configurable cross-origin resource sharing
- **Rate Limiting**: Prevents abuse and DDoS attacks
- **TLS 1.3**: Encrypted communication (when enabled)
- **JWT Authentication**: Stateless authentication
- **Role-Based Access Control**: Fine-grained permissions

## Requirements Addressed

- **Requirement 13.1**: TLS 1.3 encryption for all network traffic
- **Requirement 13.1**: Rate limiting per user and IP address
- **Requirement 8.4**: Role-based access control
