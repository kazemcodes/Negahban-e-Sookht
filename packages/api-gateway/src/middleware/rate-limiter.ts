import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { config } from '../config';

// Rate limiter per user (based on JWT token)
export const userRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequestsPerWindow,
  keyGenerator: (req: Request) => {
    // Use user ID from JWT if authenticated, otherwise fall back to IP
    return (req as any).user?.id || req.ip || 'anonymous';
  },
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: 'Too many requests',
      message: 'Rate limit exceeded. Please try again later.',
      retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter per IP address
export const ipRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequestsPerIP,
  keyGenerator: (req: Request) => req.ip || 'unknown',
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: 'Too many requests',
      message: 'IP rate limit exceeded. Please try again later.',
      retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limiter for authentication endpoints
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per 15 minutes
  keyGenerator: (req: Request) => req.ip || 'unknown',
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: 'Too many authentication attempts',
      message: 'Please try again later.',
      retryAfter: 900, // 15 minutes in seconds
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});
