import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authGuard } from '../../middlewares/authGuard.js';
import { routeParam } from '../../utils/request.js';
import { UserModel } from '../auth/model.js';
import { FriendshipModel } from './model.js';

const requestSchema = z.object({ recipientId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const peopleSearchSchema = z.object({ q: z.string().trim().min(2).max(40) }).strict();
export const socialRouter = Router();
const peopleSearchLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
});

socialRouter.use(authGuard);

socialRouter.get('/users', peopleSearchLimiter, async (req, res, next) => {
  const parsed = peopleSearchSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Search needs at least 2 characters' });
    return;
  }
  const escapedQuery = parsed.data.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    const users = await UserModel.find({
      _id: { $ne: req.userId },
      $or: [
        { username: { $regex: `^${escapedQuery}`, $options: 'i' } },
        { displayName: { $regex: escapedQuery, $options: 'i' } }
      ]
    })
      .select('displayName username avatarUrl')
      .sort({ username: 1 })
      .limit(20)
      .lean();
    res.json({
      data: users.map((user) => ({
        id: user._id.toString(),
        displayName: user.displayName,
        username: user.username,
        avatarUrl: user.avatarUrl
      }))
    });
  } catch (error) {
    next(error);
  }
});

socialRouter.get('/friends', async (req, res, next) => {
  try {
    const links = await FriendshipModel.find({
      status: 'accepted',
      $or: [{ requesterId: req.userId }, { recipientId: req.userId }]
    }).select('requesterId recipientId').lean();
    const friendIds = links.map((link) => link.requesterId.equals(req.userId)
      ? link.recipientId
      : link.requesterId);
    const friends = await UserModel.find({ _id: { $in: friendIds } })
      .select('displayName username avatarUrl presence').lean();
    const visibleFriends = friends.map((friend) => ({
      id: friend._id.toString(),
      displayName: friend.displayName,
      username: friend.username,
      avatarUrl: friend.avatarUrl,
      presence: friend.presence?.visibility === 'nobody'
        ? { status: 'offline' as const, lastSeenAt: null, currentSongId: null, currentTrack: null, isPlaying: false }
        : {
            status: friend.presence?.status ?? 'offline',
            lastSeenAt: friend.presence?.lastSeenAt ?? null,
            currentSongId: friend.presence?.currentSongId ?? null,
            isPlaying: friend.presence?.isPlaying ?? false,
            currentTrack: friend.presence?.currentTrackTitle && friend.presence.currentTrackArtist
              ? {
                  title: friend.presence.currentTrackTitle,
                  artist: friend.presence.currentTrackArtist,
                  album: friend.presence.currentTrackAlbum ?? null
                }
              : null
          }
    }));
    res.json({ data: visibleFriends });
  } catch (error) {
    next(error);
  }
});

socialRouter.get('/requests', async (req, res, next) => {
  try {
    const requests = await FriendshipModel.find({ recipientId: req.userId, status: 'pending' })
      .populate('requesterId', 'displayName username avatarUrl').sort({ createdAt: -1 }).lean();
    res.json({ data: requests });
  } catch (error) {
    next(error);
  }
});

socialRouter.get('/requests/outgoing', async (req, res, next) => {
  try {
    const requests = await FriendshipModel.find({ requesterId: req.userId, status: 'pending' })
      .populate('recipientId', 'displayName username avatarUrl')
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ data: requests });
  } catch (error) {
    next(error);
  }
});

socialRouter.post('/requests', async (req, res, next) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.recipientId.toLowerCase() === req.userId.toHexString()) {
    res.status(400).json({ error: 'Invalid friend request' });
    return;
  }
  try {
    const recipientId = new Types.ObjectId(parsed.data.recipientId);
    const recipient = await UserModel.exists({ _id: recipientId });
    if (!recipient) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const existing = await FriendshipModel.findOne({
      $or: [
        { requesterId: req.userId, recipientId },
        { requesterId: recipientId, recipientId: req.userId }
      ]
    });
    if (existing) {
      if (existing.status !== 'declined') {
        res.status(409).json({ error: 'A friendship or request already exists' });
        return;
      }
      const reopened = await FriendshipModel.findOneAndUpdate(
        { _id: existing._id, status: 'declined' },
        {
          $set: {
            requesterId: req.userId,
            recipientId,
            status: 'pending',
            respondedAt: null
          }
        },
        { new: true, runValidators: true }
      );
      if (reopened) {
        res.status(201).json({ data: reopened });
        return;
      }
      res.status(409).json({ error: 'A friend request changed while you were sending it. Please retry.' });
      return;
    }
    const friendship = await FriendshipModel.create({ requesterId: req.userId, recipientId });
    res.status(201).json({ data: friendship });
  } catch (error) {
    next(error);
  }
});

socialRouter.delete('/requests/:requestId', async (req, res, next) => {
  const requestId = routeParam(req, 'requestId');
  if (!requestId || !Types.ObjectId.isValid(requestId)) {
    res.status(400).json({ error: 'Invalid request ID' });
    return;
  }
  try {
    const request = await FriendshipModel.findOneAndDelete({
      _id: requestId,
      requesterId: req.userId,
      status: 'pending'
    });
    if (!request) {
      res.status(404).json({ error: 'Outgoing friend request not found' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

socialRouter.post('/requests/:requestId/accept', async (req, res, next) => {
  const requestId = routeParam(req, 'requestId');
  if (!requestId || !Types.ObjectId.isValid(requestId)) {
    res.status(400).json({ error: 'Invalid request ID' });
    return;
  }
  try {
    const friendship = await FriendshipModel.findOneAndUpdate(
      { _id: requestId, recipientId: req.userId, status: 'pending' },
      { $set: { status: 'accepted', respondedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!friendship) {
      res.status(404).json({ error: 'Friend request not found' });
      return;
    }
    res.json({ data: friendship });
  } catch (error) {
    next(error);
  }
});

socialRouter.post('/requests/:requestId/decline', async (req, res, next) => {
  const requestId = routeParam(req, 'requestId');
  if (!requestId || !Types.ObjectId.isValid(requestId)) {
    res.status(400).json({ error: 'Invalid request ID' });
    return;
  }
  try {
    const friendship = await FriendshipModel.findOneAndUpdate(
      { _id: requestId, recipientId: req.userId, status: 'pending' },
      { $set: { status: 'declined', respondedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!friendship) {
      res.status(404).json({ error: 'Friend request not found' });
      return;
    }
    res.json({ data: friendship });
  } catch (error) {
    next(error);
  }
});

socialRouter.delete('/friends/:friendId', async (req, res, next) => {
  const friendParam = routeParam(req, 'friendId');
  if (!friendParam || !Types.ObjectId.isValid(friendParam)) {
    res.status(400).json({ error: 'Invalid friend ID' });
    return;
  }
  try {
    const friendId = new Types.ObjectId(friendParam);
    if (friendId.equals(req.userId)) {
      res.status(400).json({ error: 'Invalid friend ID' });
      return;
    }
    const friendship = await FriendshipModel.findOneAndDelete({
      status: 'accepted',
      $or: [
        { requesterId: req.userId, recipientId: friendId },
        { requesterId: friendId, recipientId: req.userId }
      ]
    });
    if (!friendship) {
      res.status(404).json({ error: 'Friend not found' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
