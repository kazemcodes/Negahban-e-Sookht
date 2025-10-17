# FuelShield User Service

User authentication and authorization service with JWT-based authentication, two-factor authentication, and role-based access control.

## Features

- **User Management**: CRUD operations for user accounts
- **JWT Authentication**: Access and refresh token-based authentication (Requirement 8.4)
- **Two-Factor Authentication**: TOTP-based 2FA for elevated roles (Requirement 13.2)
- **Role-Based Access Control**: Four user roles with different permissions (Requirement 8.4)
- **Session Management**: Track and manage user sessions with invalidation on password change
- **Password Security**: Strong password requirements and bcrypt hashing

## User Roles

1. **ATTENDANT**: Station attendants who receive alerts and can take immediate action
2. **MANAGER**: Station managers with blacklist management and configuration access
3. **REGIONAL_ADMIN**: Administrators overseeing multiple stations with elevated permissions
4. **LAW_ENFORCEMENT**: Read-only access to incidents and audit logs

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

### Database Setup

The service requires the following database tables:
- `users` - User accounts
- `user_stations` - User-station associations
- `user_sessions` - JWT refresh token sessions
- `user_backup_codes` - 2FA backup codes

Run the migration:
```bash
psql -U postgres -d fuelshield -f src/migrations/001_add_sessions_table.sql
```

## API Endpoints

### Authentication Routes

#### POST /auth/login
Login with username and password.

**Request:**
```json
{
  "username": "john_doe",
  "password": "SecurePass123!",
  "twoFactorToken": "123456" // Optional, required if 2FA is enabled
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc...",
  "user": {
    "id": "uuid",
    "username": "john_doe",
    "email": "john@example.com",
    "role": "MANAGER",
    "stationIds": ["station-uuid"],
    "twoFactorEnabled": false
  }
}
```

#### POST /auth/register
Register a new user (requires appropriate permissions).

**Request:**
```json
{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePass123!",
  "phone": "+1234567890",
  "role": "ATTENDANT",
  "stationIds": ["station-uuid"]
}
```

#### POST /auth/refresh
Refresh access token using refresh token.

**Request:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGc..."
}
```

#### POST /auth/logout
Logout and invalidate refresh token.

**Request:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

#### GET /auth/verify
Verify access token (used by API Gateway).

**Headers:**
```
Authorization: Bearer <access-token>
```

### User Management Routes

All user routes require authentication.

#### GET /users
List users with optional filters.

**Query Parameters:**
- `role`: Filter by role
- `stationId`: Filter by station
- `limit`: Results per page (default: 50)
- `offset`: Pagination offset (default: 0)

#### GET /users/:id
Get user by ID.

#### PUT /users/:id
Update user information.

**Request:**
```json
{
  "email": "newemail@example.com",
  "phone": "+1234567890",
  "role": "MANAGER",
  "stationIds": ["station-uuid"],
  "preferences": {
    "language": "en",
    "alertChannels": {
      "HIGH": ["PUSH", "SMS", "EMAIL"],
      "MEDIUM": ["PUSH", "EMAIL"],
      "LOW": ["PUSH"]
    }
  }
}
```

#### DELETE /users/:id
Delete user (Regional Admin only).

#### POST /users/:id/change-password
Change user password.

**Request:**
```json
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass123!"
}
```

#### POST /users/:id/setup-2fa
Initiate 2FA setup.

**Response:**
```json
{
  "message": "2FA setup initiated",
  "qrCode": "data:image/png;base64,...",
  "backupCodes": ["CODE1234", "CODE5678", ...],
  "instructions": "Scan the QR code with your authenticator app..."
}
```

#### POST /users/:id/enable-2fa
Enable 2FA after setup.

**Request:**
```json
{
  "token": "123456"
}
```

#### POST /users/:id/disable-2fa
Disable 2FA (not allowed for Regional Admin and Law Enforcement roles).

## Two-Factor Authentication

### Requirements (Requirement 13.2)

- **REGIONAL_ADMIN** and **LAW_ENFORCEMENT** roles MUST have 2FA enabled
- These roles cannot disable 2FA
- Other roles can optionally enable 2FA

### Setup Process

1. Call `POST /users/:id/setup-2fa` to generate QR code and backup codes
2. Scan QR code with authenticator app (Google Authenticator, Authy, etc.)
3. Call `POST /users/:id/enable-2fa` with a token from the app to verify and enable
4. Save backup codes securely for account recovery

### Login with 2FA

When 2FA is enabled, the login endpoint requires the `twoFactorToken` field:

```json
{
  "username": "john_doe",
  "password": "SecurePass123!",
  "twoFactorToken": "123456"
}
```

## Session Management

- Access tokens expire after 15 minutes (configurable)
- Refresh tokens expire after 7 days (configurable)
- Sessions are invalidated when:
  - User logs out
  - User changes password
  - Refresh token expires
- Maximum 5 active sessions per user (configurable)

## Password Requirements

Passwords must meet the following criteria:
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character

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

## Security Features

- **bcrypt**: Password hashing with configurable salt rounds
- **JWT**: Stateless authentication with separate access and refresh tokens
- **TOTP**: Time-based one-time passwords for 2FA
- **Session Tracking**: Monitor and manage active user sessions
- **Password Strength**: Enforced password complexity requirements
- **Role-Based Access**: Fine-grained permissions based on user roles

## Requirements Addressed

- **Requirement 8.4**: Role-based access control with four user roles
- **Requirement 13.2**: Two-factor authentication for Regional Admin and Law Enforcement roles
- **Task 4.2**: JWT-based authentication with refresh tokens
- **Task 4.2**: Session management with invalidation on password change
