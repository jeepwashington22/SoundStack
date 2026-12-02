import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { app } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createSocketServer } from './config/socket.js';

async function start(): Promise<void> {
  if (env.NODE_ENV !== 'development') {
    await connectDatabase();
  }

  const httpServer = createServer(app);
  const io = createSocketServer(httpServer);
  httpServer.listen(env.PORT, () => {
    console.info(`SoundStack API listening on port ${env.PORT}`);
  });

  let shuttingDown = false;
  let databaseRetryTimer: NodeJS.Timeout | undefined;

  const connectDatabaseWithRetry = (): void => {
    void connectDatabase().catch((error: unknown) => {
      if (shuttingDown) return;
      const message = error instanceof Error ? error.message : 'Unknown database connection error';
      console.error(`MongoDB is unavailable; retrying in 15 seconds: ${message}`);
      databaseRetryTimer = setTimeout(connectDatabaseWithRetry, 15_000);
    });
  };

  if (env.NODE_ENV === 'development') {
    connectDatabaseWithRetry();
  }

  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (databaseRetryTimer) clearTimeout(databaseRetryTimer);
    console.info(`${signal} received; closing HTTP server`);
    io.close(() => {
      void mongoose.disconnect().catch((error: unknown) => {
        console.error('MongoDB shutdown failed', error);
        process.exitCode = 1;
      });
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error: unknown) => {
  console.error('SoundStack failed to start', error);
  process.exitCode = 1;
});
