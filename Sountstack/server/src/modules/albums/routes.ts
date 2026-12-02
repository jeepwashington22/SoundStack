import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authGuard } from '../../middlewares/authGuard.js';
import { routeParam } from '../../utils/request.js';
import { SongModel } from '../music/model.js';
import { AlbumModel } from './model.js';

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(''),
  coverUrl: z.string().url().nullable().optional(),
  visibility: z.enum(['public', 'private']).default('private'),
  trackIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(500).default([])
}).strict();
const trackSchema = z.object({ songId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();

export const albumsRouter = Router();

albumsRouter.get('/', authGuard, async (req, res, next) => {
  try {
    const albums = await AlbumModel.find({ $or: [{ ownerId: req.userId }, { visibility: 'public' }] })
      .populate('tracks', 'title artist albumTitle durationSeconds coverUrl audioUrl genres')
      .sort({ updatedAt: -1 }).lean();
    res.json({ data: albums });
  } catch (error) {
    next(error);
  }
});

albumsRouter.post('/', authGuard, async (req, res, next) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid album details', details: parsed.error.flatten() });
    return;
  }
  try {
    const uniqueTrackIds = [...new Set(parsed.data.trackIds)];
    const trackIds = uniqueTrackIds.map((id) => new Types.ObjectId(id));
    if (trackIds.length) {
      const trackAvailability = parsed.data.visibility === 'public'
        ? { visibility: 'public' }
        : { $or: [{ visibility: 'public' }, { ownerId: req.userId }] };
      const availableTracks = await SongModel.countDocuments({
        _id: { $in: trackIds },
        ...trackAvailability
      });
      if (availableTracks !== uniqueTrackIds.length) {
        res.status(400).json({ error: 'One or more tracks are unavailable' });
        return;
      }
    }
    const album = await AlbumModel.create({
      ownerId: req.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      coverUrl: parsed.data.coverUrl,
      visibility: parsed.data.visibility,
      tracks: trackIds
    });
    res.status(201).json({ data: album });
  } catch (error) {
    next(error);
  }
});

albumsRouter.get('/:albumId', authGuard, async (req, res, next) => {
  const albumId = routeParam(req, 'albumId');
  if (!albumId || !Types.ObjectId.isValid(albumId)) {
    res.status(400).json({ error: 'Invalid album ID' });
    return;
  }
  try {
    const album = await AlbumModel.findOne({
      _id: albumId,
      $or: [{ ownerId: req.userId }, { visibility: 'public' }]
    }).populate('tracks', 'title artist albumTitle durationSeconds coverUrl audioUrl genres').lean();
    if (!album) {
      res.status(404).json({ error: 'Album not found' });
      return;
    }
    res.json({ data: album });
  } catch (error) {
    next(error);
  }
});

albumsRouter.put('/:albumId/tracks', authGuard, async (req, res, next) => {
  const albumId = routeParam(req, 'albumId');
  const parsed = trackSchema.safeParse(req.body);
  if (!parsed.success || !albumId || !Types.ObjectId.isValid(albumId)) {
    res.status(400).json({ error: 'Invalid album or track ID' });
    return;
  }
  try {
    const [album, song] = await Promise.all([
      AlbumModel.findOne({ _id: albumId, ownerId: req.userId }),
      SongModel.findOne({
        _id: parsed.data.songId,
        $or: [{ visibility: 'public' }, { ownerId: req.userId }]
      }).select('_id')
    ]);
    if (!album) {
      res.status(404).json({ error: 'Album not found' });
      return;
    }
    if (!song) {
      res.status(404).json({ error: 'Track not found' });
      return;
    }
    if (album.visibility === 'public' && !(await SongModel.exists({ _id: song._id, visibility: 'public' }))) {
      res.status(400).json({ error: 'Public albums can only contain public tracks' });
      return;
    }
    if (album.tracks.some((id) => id.toString() === parsed.data.songId)) {
      res.status(409).json({ error: 'Track is already in this album' });
      return;
    }
    album.tracks.push(song._id);
    await album.save();
    res.json({ data: album });
  } catch (error) {
    next(error);
  }
});

albumsRouter.delete('/:albumId/tracks/:songId', authGuard, async (req, res, next) => {
  const albumId = routeParam(req, 'albumId');
  const songId = routeParam(req, 'songId');
  if (!albumId || !songId || !Types.ObjectId.isValid(albumId) || !Types.ObjectId.isValid(songId)) {
    res.status(400).json({ error: 'Invalid album or track ID' });
    return;
  }
  try {
    const album = await AlbumModel.findOne({ _id: albumId, ownerId: req.userId });
    if (!album) {
      res.status(404).json({ error: 'Album not found' });
      return;
    }
    album.tracks = album.tracks.filter((id) => id.toString() !== songId);
    await album.save();
    res.json({ data: album });
  } catch (error) {
    next(error);
  }
});

albumsRouter.patch('/:albumId', authGuard, async (req, res, next) => {
  const albumId = routeParam(req, 'albumId');
  const patchSchema = createSchema.omit({ trackIds: true }).partial().strict();
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success || !albumId || !Types.ObjectId.isValid(albumId)) {
    res.status(400).json({ error: 'Invalid album update' });
    return;
  }
  try {
    if (parsed.data.visibility === 'public') {
      const album = await AlbumModel.findOne({ _id: albumId, ownerId: req.userId }).select('tracks');
      if (!album) {
        res.status(404).json({ error: 'Album not found' });
        return;
      }
      const publicTracks = await SongModel.countDocuments({
        _id: { $in: album.tracks },
        visibility: 'public'
      });
      if (publicTracks !== album.tracks.length) {
        res.status(400).json({ error: 'Remove private tracks before making this album public' });
        return;
      }
    }
    const album = await AlbumModel.findOneAndUpdate(
      { _id: albumId, ownerId: req.userId },
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!album) {
      res.status(404).json({ error: 'Album not found' });
      return;
    }
    res.json({ data: album });
  } catch (error) {
    next(error);
  }
});

albumsRouter.delete('/:albumId', authGuard, async (req, res, next) => {
  const albumId = routeParam(req, 'albumId');
  if (!albumId || !Types.ObjectId.isValid(albumId)) {
    res.status(400).json({ error: 'Invalid album ID' });
    return;
  }
  try {
    const album = await AlbumModel.findOneAndDelete({ _id: albumId, ownerId: req.userId });
    if (!album) {
      res.status(404).json({ error: 'Album not found' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
