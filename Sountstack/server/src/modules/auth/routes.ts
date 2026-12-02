import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import type { Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { authGuard } from '../../middlewares/authGuard.js';
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from './passwordResetEmail.js';
import { UserModel } from './model.js';

const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/).transform((value) => value.toLowerCase()),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128)
}).strict();
const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128)
}).strict();
const refreshSchema = z.string().min(32).max(256);
const emailSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase())
}).strict();
const passwordResetSchema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(10).max(128)
}).strict();
const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(240).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  presenceVisibility: z.enum(['friends', 'nobody']).optional()
}).strict();

export const authRouter = Router();
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false
});
const resetAttemptLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function issueAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: 15 * 60 });
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie('soundstack.refresh', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
}

function publicUser(user: { _id: Types.ObjectId; displayName: string; username: string; email: string; avatarUrl?: string | null; bio?: string }): object {
  return {
    id: user._id.toString(),
    displayName: user.displayName,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    bio: user.bio ?? ''
  };
}

async function issueSession(userId: string): Promise<{ accessToken: string; refreshToken: string }> {
  const refreshToken = randomBytes(48).toString('base64url');
  await UserModel.updateOne({ _id: userId }, { $set: { refreshTokenHash: tokenHash(refreshToken) } });
  return { accessToken: issueAccessToken(userId), refreshToken };
}

authRouter.post('/forgot-password', passwordResetLimiter, async (req, res, next) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address' });
    return;
  }
  if (!isPasswordResetEmailConfigured()) {
    res.status(503).json({ error: 'Password reset email is not configured on this server' });
    return;
  }

  try {
    const user = await UserModel.findOne({ email: parsed.data.email });
    const message = 'If an account exists for that email, a password reset link will be sent.';
    if (!user) {
      res.json({ message });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    const tokenDigest = tokenHash(token);
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { passwordResetTokenHash: tokenDigest, passwordResetExpiresAt: new Date(Date.now() + 30 * 60_000) } }
    );
    try {
      await sendPasswordResetEmail(user.email, token);
    } catch (error) {
      await UserModel.updateOne(
        { _id: user._id, passwordResetTokenHash: tokenDigest },
        { $set: { passwordResetTokenHash: null, passwordResetExpiresAt: null } }
      );
      throw error;
    }
    res.json({ message });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/reset-password', resetAttemptLimiter, async (req, res, next) => {
  const parsed = passwordResetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid or expired password reset link' });
    return;
  }

  try {
    const updatedUser = await UserModel.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash(parsed.data.token),
        passwordResetExpiresAt: { $gt: new Date() }
      },
      {
        $set: {
          passwordHash: await bcrypt.hash(parsed.data.password, 12),
          refreshTokenHash: null,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null
        }
      },
      { new: true }
    );
    if (!updatedUser) {
      res.status(400).json({ error: 'Invalid or expired password reset link' });
      return;
    }
    res.json({ message: 'Your password has been reset. You can now sign in.' });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/register', async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details', details: parsed.error.flatten() });
    return;
  }
  try {
    const user = await UserModel.create({
      displayName: parsed.data.displayName,
      username: parsed.data.username,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 12)
    });
    const session = await issueSession(user.id);
    setRefreshCookie(res, session.refreshToken);
    res.status(201).json({ data: { user: publicUser(user), accessToken: session.accessToken } });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid login details' });
    return;
  }
  try {
    const user = await UserModel.findOne({ email: parsed.data.email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      res.status(401).json({ error: 'Email or password is incorrect' });
      return;
    }
    const session = await issueSession(user.id);
    setRefreshCookie(res, session.refreshToken);
    res.json({ data: { user: publicUser(user), accessToken: session.accessToken } });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  const parsed = refreshSchema.safeParse(req.cookies?.['soundstack.refresh']);
  if (!parsed.success) {
    res.status(401).json({ error: 'Invalid refresh token' });
    return;
  }
  try {
    const refreshToken = randomBytes(48).toString('base64url');
    const user = await UserModel.findOneAndUpdate(
      { refreshTokenHash: tokenHash(parsed.data) },
      { $set: { refreshTokenHash: tokenHash(refreshToken) } },
      { new: true }
    );
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired refresh token' });
      return;
    }
    setRefreshCookie(res, refreshToken);
    res.json({ data: { accessToken: issueAccessToken(user.id) } });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', authGuard, async (req, res, next) => {
  try {
    await UserModel.updateOne({ _id: req.userId }, { $set: { refreshTokenHash: null } });
    res.clearCookie('soundstack.refresh', {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1/auth'
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', authGuard, async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ data: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.patch('/me', authGuard, async (req, res, next) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update', details: parsed.error.flatten() });
    return;
  }
  const { presenceVisibility, ...profile } = parsed.data;
  const update: Record<string, unknown> = { ...profile };
  if (presenceVisibility) update['presence.visibility'] = presenceVisibility;
  if (Object.keys(update).length === 0) {
    res.status(400).json({ error: 'At least one profile field is required' });
    return;
  }
  try {
    const user = await UserModel.findByIdAndUpdate(
      req.userId,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ data: publicUser(user) });
  } catch (error) {
    next(error);
  }
});
