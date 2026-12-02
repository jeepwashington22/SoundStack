import { http } from './http';

export interface ApiSong {
  _id: string;
  title: string;
  artist: string;
  albumTitle: string | null;
  genres: string[];
  durationSeconds: number;
  coverUrl: string | null;
  audioUrl: string;
  providerUrl?: string | null;
  licenseUrl?: string | null;
}

export interface CatalogPage {
  data: ApiSong[];
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ApiAlbum {
  _id: string;
  ownerId: string;
  title: string;
  description: string;
  coverUrl: string | null;
  visibility: 'public' | 'private';
  tracks: ApiSong[] | string[];
}

export interface PageResult<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

export async function fetchGenres(): Promise<string[]> {
  const { data } = await http.get<{ data: string[] }>('/music/genres');
  return data.data;
}

export async function searchSongs(params: { q?: string; genre?: string; page?: number; limit?: number } = {}): Promise<PageResult<ApiSong>> {
  const { data } = await http.get<PageResult<ApiSong>>('/music/songs', { params });
  return data;
}

export async function searchJamendoCatalog(params: { q?: string; genre?: string; page?: number; limit?: number } = {}): Promise<CatalogPage> {
  const { data } = await http.get<CatalogPage>('/music/catalog', { params });
  return data;
}

export async function fetchSong(songId: string): Promise<ApiSong> {
  const { data } = await http.get<{ data: ApiSong }>(`/music/songs/${songId}`);
  return data.data;
}

export async function fetchAlbums(): Promise<ApiAlbum[]> {
  const { data } = await http.get<{ data: ApiAlbum[] }>('/albums');
  return data.data;
}

export async function fetchAlbum(albumId: string): Promise<ApiAlbum> {
  const { data } = await http.get<{ data: ApiAlbum }>(`/albums/${albumId}`);
  return data.data;
}

export async function createAlbum(input: { title: string; description?: string; coverUrl?: string | null; visibility?: 'public' | 'private'; trackIds?: string[] }): Promise<ApiAlbum> {
  const { data } = await http.post<{ data: ApiAlbum }>('/albums', input);
  return data.data;
}

export async function addTrackToAlbum(albumId: string, songId: string): Promise<ApiAlbum> {
  const { data } = await http.put<{ data: ApiAlbum }>(`/albums/${albumId}/tracks`, { songId });
  return data.data;
}

export async function removeTrackFromAlbum(albumId: string, songId: string): Promise<void> {
  await http.delete(`/albums/${albumId}/tracks/${songId}`);
}
