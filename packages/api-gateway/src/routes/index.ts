import { Router } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { config } from '../config';
import { authenticate, authorize } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rate-limiter';

const router = Router();

// Health check endpoint
router.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// Authentication routes (no auth required, but rate limited)
router.use(
  '/api/v1/auth',
  authRateLimiter,
  createProxyMiddleware({
    target: config.services.userService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/auth': '/auth',
    },
  })
);

// User management routes (authenticated)
router.use(
  '/api/v1/users',
  authenticate,
  authorize('MANAGER', 'REGIONAL_ADMIN'),
  createProxyMiddleware({
    target: config.services.userService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/users': '/users',
    },
  })
);

// Blacklist routes (authenticated)
router.use(
  '/api/v1/blacklist',
  authenticate,
  authorize('MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT'),
  createProxyMiddleware({
    target: config.services.blacklistService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/blacklist': '/blacklist',
    },
  })
);

// Incident routes (authenticated)
router.use(
  '/api/v1/incidents',
  authenticate,
  createProxyMiddleware({
    target: config.services.incidentService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/incidents': '/incidents',
    },
  })
);

// Analytics routes (authenticated, manager and above)
router.use(
  '/api/v1/analytics',
  authenticate,
  authorize('MANAGER', 'REGIONAL_ADMIN', 'LAW_ENFORCEMENT'),
  createProxyMiddleware({
    target: config.services.analyticsService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/analytics': '/analytics',
    },
  })
);

// Notification routes (authenticated)
router.use(
  '/api/v1/notifications',
  authenticate,
  createProxyMiddleware({
    target: config.services.notificationService,
    changeOrigin: true,
    pathRewrite: {
      '^/api/v1/notifications': '/notifications',
    },
  })
);

export default router;
