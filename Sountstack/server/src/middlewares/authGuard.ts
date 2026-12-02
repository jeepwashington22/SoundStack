import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { UserModel } from '../modules/auth/model.js';

declare global {
  namespace Express {
    interface Request {
      userId: Types.ObjectId;
    }
  }
}

export async function authGuard(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  let claims: string | jwt.JwtPayload;
  try {
    claims = jwt.verify(token, env.JWT_SECRET);
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
    return;
  }
  if (typeof claims === 'string' || typeof claims.sub !== 'string' || !Types.ObjectId.isValid(claims.sub)) {
    res.status(401).json({ error: 'Invalid authentication token' });
    return;
  }

  const userId = new Types.ObjectId(claims.sub);
  try {
    if (!(await UserModel.exists({ _id: userId }))) {
      res.status(401).json({ error: 'Account no longer exists' });
      return;
    }
    req.userId = userId;
    next();
  } catch (error) {
    next(error);
  }
}
