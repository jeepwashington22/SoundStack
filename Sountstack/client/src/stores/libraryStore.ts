import { defineStore } from 'pinia';
import { ref } from 'vue';
import { fetchAlbums, fetchGenres, searchSongs, type ApiAlbum, type ApiSong } from '@/api/music';
import { usePlayerStore } from './playerStore';

export const useLibraryStore = defineStore('library', () => {
  const songs = ref<ApiSong[]>([]);
  const albums = ref<ApiAlbum[]>([]);
  const genres = ref<string[]>([]);
  const loading = ref(false);
  const albumsLoading = ref(false);
  const error = ref<string | null>(null);

  async function loadLibrary(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      const [songPage, nextAlbums, nextGenres] = await Promise.all([
        searchSongs(),
        fetchAlbums(),
        fetchGenres()
      ]);
      songs.value = songPage.data;
      albums.value = nextAlbums;
      genres.value = nextGenres;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Unable to load your library';
      throw cause;
    } finally {
      loading.value = false;
    }
  }

  async function loadAlbums(): Promise<void> {
    albumsLoading.value = true;
    error.value = null;
    try {
      albums.value = await fetchAlbums();
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Unable to load albums';
      throw cause;
    } finally {
      albumsLoading.value = false;
    }
  }

  async function search(query: string, genre?: string): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      songs.value = (await searchSongs({ q: query || undefined, genre })).data;
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Search failed';
      throw cause;
    } finally {
      loading.value = false;
    }
  }

  function playSong(song: ApiSong): void {
    const player = usePlayerStore();
    player.playApiSong(song);
  }

  return { songs, albums, genres, loading, albumsLoading, error, loadLibrary, loadAlbums, search, playSong };
});
