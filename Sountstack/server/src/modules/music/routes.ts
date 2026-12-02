import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireDatabase } from '../../middlewares/requireDatabase.js';
import { routeParam } from '../../utils/request.js';
import { JamendoCatalogError, searchJamendoCatalog } from './jamendo.service.js';
import { SongModel } from './model.js';

const listQuery = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
const catalogQuery = z.object({
  q: z.string().trim().max(120).optional(),
  genre: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const musicRouter = Router();
const catalogLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
});

musicRouter.get('/catalog', catalogLimiter, async (req, res, next) => {
  const parsed = catalogQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid music catalog query', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await searchJamendoCatalog({
      page: parsed.data.page,
      limit: parsed.data.limit,
      ...(parsed.data.q ? { query: parsed.data.q } : {}),
      ...(parsed.data.genre ? { genre: parsed.data.genre } : {})
    });
    res.json(result);
  } catch (error) {
    if (error instanceof JamendoCatalogError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    next(error);
  }
});

musicRouter.use(requireDatabase);

musicRouter.get('/genres', async (_req, res, next) => {
  try {
    const genres = await SongModel.distinct('genres', { visibility: 'public' });
    res.json({ data: genres.sort((a, b) => a.localeCompare(b)) });
  } catch (error) {
    next(error);
  }
});

musicRouter.get('/songs', async (req, res, next) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid song query', details: parsed.error.flatten() });
    return;
  }
  const { q, genre, page, limit } = parsed.data;
  const filter: Record<string, unknown> = { visibility: 'public' };
  if (genre) filter.genres = genre;
  if (q) filter.$text = { $search: q };

  try {
    const [songs, total] = await Promise.all([
      SongModel.find(filter)
        .select('title artist albumTitle genres durationSeconds coverUrl audioUrl')
        .sort(q ? { score: { $meta: 'textScore' } } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SongModel.countDocuments(filter)
    ]);
    res.json({ data: songs, page, limit, total });
  } catch (error) {
    next(error);
  }
});

musicRouter.get('/songs/:songId', async (req, res, next) => {
  const songId = routeParam(req, 'songId');
  if (!songId || !Types.ObjectId.isValid(songId)) {
    res.status(400).json({ error: 'Invalid song ID' });
    return;
  }
  try {
    const song = await SongModel.findOne({ _id: songId, visibility: 'public' })
      .select('title artist albumTitle genres durationSeconds coverUrl audioUrl').lean();
    if (!song) {
      res.status(404).json({ error: 'Song not found' });
      return;
    }
    res.json({ data: song });
  } catch (error) {
    next(error);
  }
});
