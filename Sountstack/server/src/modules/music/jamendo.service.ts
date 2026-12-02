import { z } from 'zod';
import { env } from '../../config/env.js';

const optionalJamendoUrl = z.string().url().or(z.literal('')).nullable().optional();

const jamendoTrackSchema = z.object({
  id: z.union([z.string(), z.number()]),
  name: z.string().min(1),
  artist_name: z.string().min(1),
  album_name: z.string().nullable().optional(),
  duration: z.coerce.number().int().positive(),
  audio: z.string().url(),
  image: optionalJamendoUrl,
  album_image: optionalJamendoUrl,
  shareurl: optionalJamendoUrl,
  license_ccurl: optionalJamendoUrl,
  tags: z.string().nullable().optional(),
  musicinfo: z.object({
    tags: z.object({
      genres: z.array(z.string()).optional()
    }).optional()
  }).optional()
});

const jamendoResponseSchema = z.object({
  headers: z.object({
    status: z.string().optional(),
    error_message: z.string().optional()
  }).optional(),
  results: z.array(jamendoTrackSchema)
});

export class JamendoCatalogError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = 'JamendoCatalogError';
  }
}

export interface JamendoSearchOptions {
  query?: string;
  genre?: string;
  page: number;
  limit: number;
}

export interface JamendoCatalogTrack {
  _id: string;
  title: string;
  artist: string;
  albumTitle: string | null;
  genres: string[];
  durationSeconds: number;
  coverUrl: string | null;
  audioUrl: string;
  providerUrl: string;
  licenseUrl: string | null;
}

export interface JamendoCatalogPage {
  data: JamendoCatalogTrack[];
  page: number;
  limit: number;
  hasMore: boolean;
}

export async function searchJamendoCatalog(options: JamendoSearchOptions): Promise<JamendoCatalogPage> {
  if (!env.JAMENDO_CLIENT_ID) {
    throw new JamendoCatalogError('Jamendo is not configured. Add JAMENDO_CLIENT_ID to server/.env.', 503);
  }

  const url = new URL('https://api.jamendo.com/v3.0/tracks/');
  url.searchParams.set('client_id', env.JAMENDO_CLIENT_ID);
  url.searchParams.set('format', 'json');
  url.searchParams.set('audioformat', 'mp31');
  url.searchParams.set('include', 'licenses musicinfo');
  url.searchParams.set('type', 'single albumtrack');
  url.searchParams.set('limit', String(options.limit));
  url.searchParams.set('offset', String((options.page - 1) * options.limit));
  if (options.query) url.searchParams.set('search', options.query);
  if (options.genre) url.searchParams.set('tags', options.genre);

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new JamendoCatalogError('Jamendo is temporarily unreachable. Please try again.', 502);
  }
  if (!response.ok) {
    throw new JamendoCatalogError('Jamendo rejected the catalog request. Check the API configuration and try again.', 502);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new JamendoCatalogError('Jamendo returned an invalid catalog response.', 502);
  }
  const parsed = jamendoResponseSchema.safeParse(payload);
  if (!parsed.success || parsed.data.headers?.status !== 'success') {
    throw new JamendoCatalogError('Jamendo could not complete the catalog request. Check JAMENDO_CLIENT_ID.', 502);
  }

  const tracks = parsed.data.results.map((track) => ({
    _id: `jamendo:${track.id}`,
    title: track.name,
    artist: track.artist_name,
    albumTitle: track.album_name || null,
    genres: track.musicinfo?.tags?.genres ?? track.tags?.split(',').map((tag) => tag.trim()).filter(Boolean) ?? [],
    durationSeconds: track.duration,
    coverUrl: track.image || track.album_image || null,
    audioUrl: track.audio,
    providerUrl: track.shareurl || `https://www.jamendo.com/track/${track.id}`,
    licenseUrl: track.license_ccurl || null
  }));

  return {
    data: tracks,
    page: options.page,
    limit: options.limit,
    hasMore: tracks.length === options.limit
  };
}
