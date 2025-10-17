import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.API_GATEWAY_PORT || '3000', 10),
  env: process.env.NODE_ENV || 'development',
  
  // TLS Configuration
  tls: {
    enabled: process.env.TLS_ENABLED === 'true',
    certPath: process.env.TLS_CERT_PATH || './certs/server.crt',
    keyPath: process.env.TLS_KEY_PATH || './certs/server.key',
  },

  // Rate Limiting Configuration
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10), // 1 minute
    maxRequestsPerWindow: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    maxRequestsPerIP: parseInt(process.env.RATE_LIMIT_MAX_PER_IP || '50', 10),
  },

  // Service URLs
  services: {
    userService: process.env.USER_SERVICE_URL || 'http://localhost:3001',
    blacklistService: process.env.BLACKLIST_SERVICE_URL || 'http://localhost:3002',
    incidentService: process.env.INCIDENT_SERVICE_URL || 'http://localhost:3003',
    analyticsService: process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3004',
    notificationService: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3005',
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    accessTokenExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  },
};
