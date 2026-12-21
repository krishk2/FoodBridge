import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import routes from './routes/index.js';
import { LOCAL_UPLOADS_DIR } from './routes/upload.routes.js';
import notFound from './middleware/notFound.js';
import errors from './middleware/errorHandler.js';
import { env } from './config/env.js';

export function createApp() {
  const app = express();
  const configuredOrigins = env.clientOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const allowedOrigins = [
    ...new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173']),
  ];

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://accounts.google.com'],
          frameSrc: ["'self'", 'https://accounts.google.com'],
          connectSrc: [
            "'self'",
            'ws:',
            'wss:',
            'https://accounts.google.com',
            'https://router.project-osrm.org',
            'https://res.cloudinary.com',
          ],
          imgSrc: [
            "'self'",
            'data:',
            'blob:',
            'https://*.tile.openstreetmap.org',
            'https://res.cloudinary.com',
            'https://*.googleusercontent.com',
            'https:',
          ],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
            'https://accounts.google.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          objectSrc: ["'none'"],
          ...(env.isProd ? {} : { upgradeInsecureRequests: null }),
        },
      },
    }),
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    }),
  );

  const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

  if (!isTest) {
    app.use(
      '/api',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
    app.use(
      ['/api/auth/login', '/api/auth/register', '/api/auth/google', '/api/auth/forgot-password'],
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 25,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  }

  app.use(morgan('dev'));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));
  app.use('/api', routes);
  app.use(notFound);
  app.use(errors);

  return app;
}

export default createApp;
