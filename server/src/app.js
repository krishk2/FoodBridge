import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import routes from './routes/index.js';
import notFound from './middleware/notFound.js';
import errors from './middleware/errorHandler.js';
import { env } from './config/env.js';

export function createApp() {
  const app = express();
  const allowedOrigins = [env.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'];

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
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

  // Global API rate limit + stricter brute-force limit for auth endpoints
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
      ['/api/auth/login', '/api/auth/register', '/api/auth/google'],
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 25,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  }

  app.use(morgan('dev'));
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', routes);
  app.use(notFound);
  app.use(errors);

  return app;
}

export default createApp;
