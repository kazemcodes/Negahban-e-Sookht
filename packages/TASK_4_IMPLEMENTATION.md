# Task 4 Implementation: API Gateway and Authentication

This document describes the implementation of Task 4 from the FuelShield specification.

## Overview

Task 4 implements the API Gateway and User Service with comprehensive authentication and authorization features.

## Subtask 4.1: API Gateway Setup

### Implementation Details

**Location**: `packages/api-gateway/`

**Technology Stack**:
- Express.js as the web framework
- `express-rate-limit` for rate limiting
- `helmet` for security headers
- `http-proxy-middleware` for service routing
- Native Node.js `https` module for TLS 1.3 support

### Features Implemented

1. **Service Routing** (`src/routes/index.ts`)
   - Routes requests to appropriate microservices
   - Path rewriting for clean API structure
   - Health check endpoint

2. **Rate Limiting** (`src/middleware/rate-limiter.ts`)
   - Per-user rate limiting: 100 requests/minute
   - Per-IP rate limiting: 50 requests/minute
   - Stricter auth endpoint limiting: 5 attempts/15 minutes
   - Configurable via environment variables

3. **TLS 1.3 Support** (`src/index.ts`)
   - Configurable TLS termination
   - Minimum TLS version set to 1.3
   - Automatic fallback to HTTP in development
   - Certificate path configuration

4. **Authentication Middleware** (`src/middleware/auth.ts`)
   - JWT token verification via User Service
   - Role-based authorization
   - Station-level access control

5. **Security Features**
   - Helmet.js security headers
   - CORS configuration
   - Request logging
   - Error handling

### Configuration

Environment variables (`.env.example`):
```
API_GATEWAY_PORT=3000
TLS_ENABLED=false
TLS_CERT_PATH=./certs/server.crt
TLS_KEY_PATH=./certs/server.key
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_MAX_PER_IP=50
```

### Requirements Addressed

- ✅ **Requirement 13.1**: TLS 1.3 encryption for all network traffic
- ✅ **Requirement 13.1**: Rate limiting per user and IP address
- ✅ Service routing to microservices
- ✅ Role-based access control integration

## Subtask 4.2: User Service Implementation

### Implementation Details

**Location**: `packages/user-service/`

**Technology Stack**:
- Express.js for REST API
- PostgreSQL for data persistence
- `bcrypt` for password hashing
- `jsonwebtoken` for JWT tokens
- `speakeasy` for TOTP 2FA
- `qrcode` for 2FA QR code generation

### Features Implemented

1. **User CRUD Operations** (`src/models/user.model.ts`)
   - Create, read, update, delete users
   - List users with filtering
   - Station association management
   - User preferences management

2. **JWT Authentication** (`src/utils/jwt.ts`, `src/controllers/auth.controller.ts`)
   - Access tokens (15-minute expiry)
   - Refresh tokens (7-day expiry)
   - Token verification
   - Secure token payload with user context

3. **Two-Factor Authentication** (`src/utils/two-factor.ts`, `src/controllers/user.controller.ts`)
   - TOTP-based 2FA using speakeasy
   - QR code generation for authenticator apps
   - Backup codes for account recovery
   - Mandatory 2FA for Regional Admin and Law Enforcement roles
   - 2FA setup and verification flow

4. **Role-Based Access Control** (`src/middleware/auth.middleware.ts`)
   - Four user roles: ATTENDANT, MANAGER, REGIONAL_ADMIN, LAW_ENFORCEMENT
   - Permission checks in controllers
   - Station-level access control
   - Role-specific 2FA requirements

5. **Session Management** (`src/models/session.model.ts`)
   - Refresh token session tracking
   - Session invalidation on password change
   - Active session listing
   - Expired session cleanup
   - IP address and user agent tracking

6. **Password Security** (`src/utils/password.ts`)
   - bcrypt hashing with configurable salt rounds
   - Password strength validation:
     - Minimum 8 characters
     - Uppercase, lowercase, number, special character required
   - Secure password change flow

### Database Schema

New tables added (`src/migrations/001_add_sessions_table.sql`):

```sql
-- User sessions for refresh token management
CREATE TABLE user_sessions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  refresh_token TEXT UNIQUE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
);

-- Backup codes for 2FA recovery
CREATE TABLE user_backup_codes (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  code_hash VARCHAR(255),
  used BOOLEAN DEFAULT FALSE,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
);
```

### API Endpoints

#### Authentication Routes (`/auth`)

- `POST /auth/login` - User login with optional 2FA
- `POST /auth/register` - User registration
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout and invalidate session
- `GET /auth/verify` - Verify token (for API Gateway)

#### User Management Routes (`/users`)

- `GET /users` - List users (Manager+)
- `GET /users/:id` - Get user details
- `PUT /users/:id` - Update user
- `DELETE /users/:id` - Delete user (Regional Admin only)
- `POST /users/:id/change-password` - Change password
- `POST /users/:id/setup-2fa` - Initiate 2FA setup
- `POST /users/:id/enable-2fa` - Enable 2FA after verification
- `POST /users/:id/disable-2fa` - Disable 2FA (not allowed for elevated roles)

### Authentication Flow

1. **Login**:
   ```
   Client → POST /auth/login → User Service
   ← Access Token + Refresh Token
   ```

2. **API Request**:
   ```
   Client → API Gateway (with Access Token)
   → API Gateway verifies token with User Service
   → Routes to appropriate microservice
   ← Response
   ```

3. **Token Refresh**:
   ```
   Client → POST /auth/refresh (with Refresh Token)
   ← New Access Token
   ```

### Two-Factor Authentication Flow

1. **Setup**:
   ```
   POST /users/:id/setup-2fa
   ← QR Code + Backup Codes
   User scans QR code with authenticator app
   POST /users/:id/enable-2fa (with TOTP token)
   ← 2FA enabled
   ```

2. **Login with 2FA**:
   ```
   POST /auth/login (username + password)
   ← requiresTwoFactor: true
   POST /auth/login (username + password + twoFactorToken)
   ← Access Token + Refresh Token
   ```

### Requirements Addressed

- ✅ **Requirement 8.4**: Role-based access control with four user roles
- ✅ **Requirement 13.2**: Two-factor authentication for Regional Admin and Law Enforcement
- ✅ JWT-based authentication with refresh tokens
- ✅ Session management with invalidation on password change
- ✅ User CRUD operations
- ✅ Password security with strength validation

## Integration

### API Gateway ↔ User Service

The API Gateway authenticates requests by calling the User Service's `/auth/verify` endpoint:

```typescript
// API Gateway middleware
const response = await fetch(`${userServiceUrl}/auth/verify`, {
  headers: { Authorization: `Bearer ${token}` }
});
const { user } = await response.json();
req.user = user;
```

### Service URLs

Configure in API Gateway `.env`:
```
USER_SERVICE_URL=http://localhost:3001
BLACKLIST_SERVICE_URL=http://localhost:3002
INCIDENT_SERVICE_URL=http://localhost:3003
ANALYTICS_SERVICE_URL=http://localhost:3004
NOTIFICATION_SERVICE_URL=http://localhost:3005
```

## Security Considerations

1. **Token Security**:
   - Short-lived access tokens (15 minutes)
   - Longer-lived refresh tokens (7 days)
   - Separate secrets for access and refresh tokens
   - Tokens include user context (role, stations)

2. **Password Security**:
   - bcrypt with 10 salt rounds (configurable)
   - Strong password requirements enforced
   - Password change invalidates all sessions

3. **2FA Security**:
   - TOTP with 30-second window
   - Backup codes hashed with bcrypt
   - Mandatory for elevated roles
   - Cannot be disabled for Regional Admin/Law Enforcement

4. **Rate Limiting**:
   - Prevents brute force attacks
   - Separate limits for auth endpoints
   - Per-user and per-IP tracking

5. **TLS 1.3**:
   - Encrypted communication
   - Modern cipher suites
   - Certificate-based authentication

## Testing

### Manual Testing

1. **Start User Service**:
   ```bash
   cd packages/user-service
   npm install
   npm run dev
   ```

2. **Start API Gateway**:
   ```bash
   cd packages/api-gateway
   npm install
   npm run dev
   ```

3. **Test Authentication**:
   ```bash
   # Register user
   curl -X POST http://localhost:3000/api/v1/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "username": "testuser",
       "email": "test@example.com",
       "password": "SecurePass123!",
       "role": "MANAGER",
       "stationIds": []
     }'

   # Login
   curl -X POST http://localhost:3000/api/v1/auth/login \
     -H "Content-Type: application/json" \
     -d '{
       "username": "testuser",
       "password": "SecurePass123!"
     }'
   ```

### Database Setup

Run migrations:
```bash
psql -U postgres -d fuelshield -f packages/user-service/src/migrations/001_add_sessions_table.sql
```

## Deployment

### Docker Support

Both services include Dockerfiles for containerized deployment:

```bash
# Build images
docker build -t fuelshield/api-gateway packages/api-gateway
docker build -t fuelshield/user-service packages/user-service

# Run with docker-compose
docker-compose up api-gateway user-service
```

### Environment Configuration

Production environment variables should be set securely:
- Use strong, random secrets for JWT tokens
- Enable TLS with valid certificates
- Configure appropriate rate limits
- Use secure database credentials

## Future Enhancements

1. **OAuth2/OIDC Support**: Integration with external identity providers
2. **Audit Logging**: Detailed authentication event logging
3. **Account Lockout**: Temporary lockout after failed attempts
4. **Password Reset**: Email-based password reset flow
5. **API Key Authentication**: Alternative auth for edge devices
6. **WebAuthn/FIDO2**: Hardware key support for 2FA

## Conclusion

Task 4 has been successfully implemented with:
- ✅ API Gateway with routing, rate limiting, and TLS 1.3 support
- ✅ User Service with JWT authentication and refresh tokens
- ✅ Two-factor authentication for elevated roles
- ✅ Role-based access control middleware
- ✅ Session management with password change invalidation
- ✅ Comprehensive security features

All requirements from the specification have been addressed, and the implementation is ready for integration with other microservices.
