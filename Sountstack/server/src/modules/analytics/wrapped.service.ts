import { Types } from 'mongoose';
import type { PipelineStage } from 'mongoose';
import { PlayHistoryModel } from './model.js';

export interface WrappedReport {
  year: number;
  totalMinutes: number;
  qualifyingPlays: number;
  topSongs: Array<{ songId: Types.ObjectId; title: string; artist: string; coverUrl: string | null; plays: number; listenedSeconds: number }>;
  topGenres: Array<{ genre: string; plays: number }>;
  topArtist: { artist: string; plays: number } | null;
  personality: 'The Explorer' | 'The Deep Diver' | 'The Mood Shifter';
}

interface WrappedAggregate {
  totals: Array<{ seconds: number; plays: number }>;
  topSongs: WrappedReport['topSongs'];
  topGenres: WrappedReport['topGenres'];
  topArtists: Array<{ artist: string; plays: number }>;
}

export function buildWrappedPipeline(userId: Types.ObjectId, year: number): PipelineStage[] {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));

  return [
    { $match: { userId, playedAt: { $gte: start, $lt: end }, listenedSeconds: { $gt: 30 } } },
    {
      $facet: {
        totals: [{ $group: { _id: null, seconds: { $sum: '$listenedSeconds' }, plays: { $sum: 1 } } }],
        topSongs: [
          { $group: { _id: '$songId', plays: { $sum: 1 }, listenedSeconds: { $sum: '$listenedSeconds' } } },
          { $sort: { plays: -1, listenedSeconds: -1 } },
          { $limit: 5 },
          { $lookup: { from: 'songs', localField: '_id', foreignField: '_id', as: 'song' } },
          { $unwind: '$song' },
          { $project: { _id: 0, songId: '$_id', title: '$song.title', artist: '$song.artist', coverUrl: '$song.coverUrl', plays: 1, listenedSeconds: 1 } }
        ],
        topGenres: [
          { $lookup: { from: 'songs', localField: 'songId', foreignField: '_id', as: 'song' } },
          { $unwind: '$song' },
          { $unwind: '$song.genres' },
          { $group: { _id: '$song.genres', plays: { $sum: 1 } } },
          { $sort: { plays: -1, _id: 1 } },
          { $limit: 3 },
          { $project: { _id: 0, genre: '$_id', plays: 1 } }
        ],
        topArtists: [
          { $lookup: { from: 'songs', localField: 'songId', foreignField: '_id', as: 'song' } },
          { $unwind: '$song' },
          { $group: { _id: '$song.artist', plays: { $sum: 1 } } },
          { $sort: { plays: -1, _id: 1 } },
          { $limit: 1 },
          { $project: { _id: 0, artist: '$_id', plays: 1 } }
        ]
      }
    }
  ];
}

export async function getWrappedReport(userId: Types.ObjectId, year: number): Promise<WrappedReport> {
  const [result] = await PlayHistoryModel.aggregate<WrappedAggregate>(buildWrappedPipeline(userId, year));
  const totals = result?.totals[0];
  const topSongs = result?.topSongs ?? [];
  const topGenres = result?.topGenres ?? [];
  const topArtist = result?.topArtists[0] ?? null;
  const genreCount = topGenres.length;
  const personality: WrappedReport['personality'] = genreCount >= 3
    ? 'The Explorer'
    : topSongs.length > 0 && topSongs[0]!.plays >= 5
      ? 'The Deep Diver'
      : 'The Mood Shifter';

  return {
    year,
    totalMinutes: Math.floor((totals?.seconds ?? 0) / 60),
    qualifyingPlays: totals?.plays ?? 0,
    topSongs,
    topGenres,
    topArtist,
    personality
  };
}
