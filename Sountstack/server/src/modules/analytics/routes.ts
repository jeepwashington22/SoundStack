import { Router } from 'express';
import { z } from 'zod';
import { authGuard } from '../../middlewares/authGuard.js';
import { SongModel } from '../music/model.js';
import { PlayHistoryModel } from './model.js';
import { getWrappedReport } from './wrapped.service.js';

const wrappedQuery = z.object({ year: z.coerce.number().int().min(2000).max(new Date().getUTCFullYear()) });
const playSchema = z.object({
  songId: z.string().regex(/^[a-f\d]{24}$/i),
  playbackId: z.string().uuid(),
  listenedSeconds: z.number().int().min(31).max(60 * 60),
  source: z.enum(['library', 'album', 'jam', 'search']).default('library')
}).strict();
export const analyticsRouter = Router();

analyticsRouter.post('/plays', authGuard, async (req, res, next) => {
  const parsed = playSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid play history event', details: parsed.error.flatten() });
    return;
  }
  try {
    const song = await SongModel.findOne({
      _id: parsed.data.songId,
      $or: [{ visibility: 'public' }, { ownerId: req.userId }]
    }).select('durationSeconds');
    if (!song) {
      res.status(404).json({ error: 'Song not found' });
      return;
    }
    if (parsed.data.listenedSeconds > song.durationSeconds) {
      res.status(400).json({ error: 'Listen duration cannot exceed track duration' });
      return;
    }
    const history = await PlayHistoryModel.create({
      userId: req.userId,
      songId: song._id,
      playbackId: parsed.data.playbackId,
      listenedSeconds: parsed.data.listenedSeconds,
      source: parsed.data.source,
      playedAt: new Date()
    });
    res.status(201).json({ data: history });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      try {
        const existing = await PlayHistoryModel.findOne({
          userId: req.userId,
          playbackId: parsed.data.playbackId
        });
        if (existing) {
          res.json({ data: existing });
          return;
        }
      } catch (lookupError) {
        next(lookupError);
        return;
      }
    }
    next(error);
  }
});

analyticsRouter.get('/most-played/personal', authGuard, async (req, res, next) => {
  const parsed = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ranking query' });
    return;
  }
  try {
    const tracks = await PlayHistoryModel.aggregate([
      { $match: { userId: req.userId } },
      { $group: { _id: '$songId', plays: { $sum: 1 }, listenedSeconds: { $sum: '$listenedSeconds' } } },
      { $sort: { plays: -1, listenedSeconds: -1 } },
      { $limit: parsed.data.limit },
      { $lookup: { from: 'songs', localField: '_id', foreignField: '_id', as: 'song' } },
      { $unwind: '$song' },
      { $project: { _id: 0, songId: '$_id', title: '$song.title', artist: '$song.artist', coverUrl: '$song.coverUrl', plays: 1, listenedSeconds: 1 } }
    ]);
    res.json({ data: tracks });
  } catch (error) {
    next(error);
  }
});

analyticsRouter.get('/most-played/trending', async (req, res, next) => {
  const parsed = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ranking query' });
    return;
  }
  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const tracks = await PlayHistoryModel.aggregate([
      { $match: { playedAt: { $gte: since } } },
      { $group: { _id: '$songId', plays: { $sum: 1 }, listenedSeconds: { $sum: '$listenedSeconds' } } },
      { $lookup: { from: 'songs', localField: '_id', foreignField: '_id', as: 'song' } },
      { $unwind: '$song' },
      { $match: { 'song.visibility': 'public' } },
      { $sort: { plays: -1, listenedSeconds: -1 } },
      { $limit: parsed.data.limit },
      { $project: { _id: 0, songId: '$_id', title: '$song.title', artist: '$song.artist', coverUrl: '$song.coverUrl', plays: 1, listenedSeconds: 1 } }
    ]);
    res.json({ data: tracks });
  } catch (error) {
    next(error);
  }
});

analyticsRouter.get('/wrapped', authGuard, async (req, res, next) => {
  const query = wrappedQuery.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: 'A valid year is required', details: query.error.flatten() });
    return;
  }

  try {
    const report = await getWrappedReport(req.userId, query.data.year);
    res.json({ data: report });
  } catch (error) {
    next(error);
  }
});
