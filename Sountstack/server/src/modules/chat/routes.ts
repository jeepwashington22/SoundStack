import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authGuard } from '../../middlewares/authGuard.js';
import { routeParam } from '../../utils/request.js';
import { FriendshipModel } from '../social/model.js';
import { MessageModel } from './model.js';

const historyQuery = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});
export const chatRouter = Router();

chatRouter.get('/:friendId', authGuard, async (req, res, next) => {
  const friendParam = routeParam(req, 'friendId');
  if (!friendParam || !Types.ObjectId.isValid(friendParam) || friendParam === req.userId.toHexString()) {
    res.status(400).json({ error: 'Invalid conversation ID' });
    return;
  }
  const parsed = historyQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid message history query' });
    return;
  }
  try {
    const friendId = new Types.ObjectId(friendParam);
    const friendship = await FriendshipModel.exists({
      status: 'accepted',
      $or: [
        { requesterId: req.userId, recipientId: friendId },
        { requesterId: friendId, recipientId: req.userId }
      ]
    });
    if (!friendship) {
      res.status(403).json({ error: 'Messages are available only between accepted friends' });
      return;
    }
    const conversationId = [req.userId.toHexString(), friendId.toHexString()].sort().join(':');
    const filter: Record<string, unknown> = { conversationId };
    if (parsed.data.before) filter.createdAt = { $lt: new Date(parsed.data.before) };
    const messages = await MessageModel.find(filter)
      .sort({ createdAt: -1 }).limit(parsed.data.limit).lean();
    res.json({ data: messages.reverse() });
  } catch (error) {
    next(error);
  }
});
