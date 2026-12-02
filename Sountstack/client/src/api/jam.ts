import { http } from './http';
import type { ApiSong } from './music';

export interface JamSession {
  code: string;
  hostId: string;
  participantIds: string[];
  queue: ApiSong[] | string[];
  currentTrackIndex: number;
  playback: {
    status: 'playing' | 'paused';
    positionSeconds: number;
    updatedAt: string;
  };
  isActive: boolean;
}

export async function createJam(input: { inviteeIds?: string[]; queue?: string[] } = {}): Promise<JamSession> {
  const { data } = await http.post<{ data: JamSession }>('/jams', input);
  return data.data;
}

export async function fetchJam(code: string): Promise<JamSession> {
  const { data } = await http.get<{ data: JamSession }>(`/jams/${code}`);
  return data.data;
}

export async function closeJam(code: string): Promise<void> {
  await http.delete(`/jams/${code}`);
}
