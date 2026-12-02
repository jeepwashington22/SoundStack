import mongoose from 'mongoose';
import type { NextFunction, Request, Response } from 'express';

export function requireDatabase(_req: Request, res: Response, next: NextFunction): void {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ error: 'The database is temporarily unavailable. Please try again shortly.' });
    return;
  }
  next();
}
