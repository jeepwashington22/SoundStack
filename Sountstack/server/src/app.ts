import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { requireDatabase } from './middlewares/requireDatabase.js';
import { albumsRouter } from './modules/albums/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { analyticsRouter } from './modules/analytics/routes.js';
import { chatRouter } from './modules/chat/routes.js';
import { jamRouter } from './modules/jam/routes.js';
import { musicRouter } from './modules/music/routes.js';
import { socialRouter } from './modules/social/routes.js';

export const app = express();

const allowedClientOrigins = env.NODE_ENV === 'development'
  ? [env.CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173']
  : env.CLIENT_ORIGIN;

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: allowedClientOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});
app.use('/api/v1/auth', requireDatabase, authRouter);
app.use('/api/v1/music', musicRouter);
app.use('/api/v1/albums', requireDatabase, albumsRouter);
app.use('/api/v1/social', requireDatabase, socialRouter);
app.use('/api/v1/chat', requireDatabase, chatRouter);
app.use('/api/v1/jams', requireDatabase, jamRouter);
app.use('/api/v1/analytics', requireDatabase, analyticsRouter);

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
    res.status(409).json({ error: 'A record with the same unique value already exists' });
    return;
  }
  console.error('Unhandled request error', error);
  res.status(500).json({ error: 'Internal server error' });
});
