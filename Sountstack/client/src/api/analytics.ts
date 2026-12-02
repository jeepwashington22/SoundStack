import { http } from './http';

export interface MostPlayedTrack {
  songId: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  plays: number;
  listenedSeconds: number;
}

export interface WrappedReport {
  year: number;
  totalMinutes: number;
  qualifyingPlays: number;
  topSongs: Array<MostPlayedTrack>;
  topGenres: Array<{ genre: string; plays: number }>;
  topArtist: { artist: string; plays: number } | null;
  personality: 'The Explorer' | 'The Deep Diver' | 'The Mood Shifter';
}

export async function recordPlay(input: {
  songId: string;
  playbackId: string;
  listenedSeconds: number;
  source: 'library' | 'album' | 'jam' | 'search';
}): Promise<void> {
  await http.post('/analytics/plays', input);
}

export async function fetchWrapped(year: number): Promise<WrappedReport> {
  const { data } = await http.get<{ data: WrappedReport }>('/analytics/wrapped', { params: { year } });
  return data.data;
}

export async function fetchMostPlayed(scope: 'personal' | 'trending', limit = 20): Promise<MostPlayedTrack[]> {
  const { data } = await http.get<{ data: MostPlayedTrack[] }>(`/analytics/most-played/${scope}`, { params: { limit } });
  return data.data;
}
