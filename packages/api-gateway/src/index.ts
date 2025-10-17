import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import https from 'https';
import http from 'http';
import fs from 'fs';
import { config } from './config';
import { userRateLimiter, ipRateLimiter } from './middleware/rate-limiter';
import routes from './routes';

const app = express();

// Security middleware
app.use(helmet({
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));

// CORS middleware
app.use(cors(config.cors));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting middleware
app.use(ipRateLimiter);
app.use(userRateLimiter);

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.path} ${res.statusCode} ${duration}ms`
    );
  });
  next();
});

// Routes
app.use(routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested resource does not exist',
    path: req.path,
  });
});

// Error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error:', err);
  
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  res.status(statusCode).json({
    error: err.name || 'Error',
    message,
    ...(config.env === 'development' && { stack: err.stack }),
  });
});

// Start server
const startServer = () => {
  if (config.tls.enabled) {
    // TLS 1.3 server
    try {
      const httpsOptions = {
        cert: fs.readFileSync(config.tls.certPath),
        key: fs.readFileSync(config.tls.keyPath),
        minVersion: 'TLSv1.3' as const,
      };

      const server = https.createServer(httpsOptions, app);
      server.listen(config.port, () => {
        console.log(`🔒 FuelShield API Gateway (HTTPS) listening on port ${config.port}`);
        console.log(`   Environment: ${config.env}`);
        console.log(`   TLS: Enabled (TLS 1.3)`);
      });
    } catch (error) {
      console.error('Failed to start HTTPS server:', error);
      console.log('Falling back to HTTP server...');
      startHttpServer();
    }
  } else {
    startHttpServer();
  }
};

const startHttpServer = () => {
  const server = http.createServer(app);
  server.listen(config.port, () => {
    console.log(`🌐 FuelShield API Gateway (HTTP) listening on port ${config.port}`);
    console.log(`   Environment: ${config.env}`);
    console.log(`   TLS: Disabled (Enable with TLS_ENABLED=true)`);
  });
};

startServer();

export default app;
