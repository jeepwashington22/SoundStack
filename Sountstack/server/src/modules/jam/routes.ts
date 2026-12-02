import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authGuard } from '../../middlewares/authGuard.js';
import { routeParam } from '../../utils/request.js';
import { JamSessionModel } from './model.js';
import { FriendshipModel } from '../social/model.js';
import { SongModel } from '../music/model.js';

const createSchema = z.object({
  inviteeIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(49).default([]),
  queue: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(200).default([])
}).strict();
export const jamRouter = Router();

jamRouter.use(authGuard);

jamRouter.post('/', async (req, res, next) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Jam session details', details: parsed.error.flatten() });
    return;
  }
  try {
    const inviteeIds = [...new Set(parsed.data.inviteeIds)].map((id) => new Types.ObjectId(id));
    if (inviteeIds.some((id) => id.equals(req.userId))) {
      res.status(400).json({ error: 'You cannot invite yourself' });
      return;
    }
    if (inviteeIds.length) {
      const acceptedLinks = await FriendshipModel.countDocuments({
        status: 'accepted',
        $or: [
          { requesterId: req.userId, recipientId: { $in: inviteeIds } },
          { requesterId: { $in: inviteeIds }, recipientId: req.userId }
        ]
      });
      if (acceptedLinks !== inviteeIds.length) {
        res.status(400).json({ error: 'All invitees must be accepted friends' });
        return;
      }
    }
    const queueIds = parsed.data.queue.map((id) => new Types.ObjectId(id));
    if (queueIds.length) {
      const availableSongs = await SongModel.countDocuments({
        _id: { $in: queueIds },
        visibility: 'public'
      });
      if (availableSongs !== new Set(parsed.data.queue).size) {
        res.status(400).json({ error: 'One or more queued tracks are unavailable' });
        return;
      }
    }
    const code = randomBytes(5).toString('hex').toUpperCase();
    const jam = await JamSessionModel.create({
      code,
      hostId: req.userId,
      participantIds: inviteeIds,
      queue: queueIds
    });
    res.status(201).json({ data: jam });
  } catch (error) {
    next(error);
  }
});

jamRouter.get('/:code', async (req, res, next) => {
  const code = routeParam(req, 'code');
  if (!code || !/^[A-Z\d]{4,12}$/.test(code)) {
    res.status(400).json({ error: 'Invalid Jam code' });
    return;
  }
  try {
    const jam = await JamSessionModel.findOne({
      code,
      isActive: true,
      $or: [{ hostId: req.userId }, { participantIds: req.userId }]
    }).populate('queue', 'title artist durationSeconds coverUrl audioUrl').lean();
    if (!jam) {
      res.status(404).json({ error: 'Jam not found' });
      return;
    }
    res.json({ data: jam });
  } catch (error) {
    next(error);
  }
});

jamRouter.delete('/:code', async (req, res, next) => {
  const code = routeParam(req, 'code');
  if (!code || !/^[A-Z\d]{4,12}$/.test(code)) {
    res.status(400).json({ error: 'Invalid Jam code' });
    return;
  }
  try {
    const jam = await JamSessionModel.findOneAndUpdate(
      { code, hostId: req.userId, isActive: true },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!jam) {
      res.status(404).json({ error: 'Jam not found' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
