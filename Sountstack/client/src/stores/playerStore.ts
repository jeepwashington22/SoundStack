import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import type { Track } from '@/types/music';
import { recordPlay } from '@/api/analytics';
import type { ApiSong } from '@/api/music';

export const usePlayerStore = defineStore('player', () => {
  const demoTracks: Track[] = [
    { id: '1', title: 'Afterglow', artist: 'Mila Sol', album: 'Blue Hour', duration: '0:24', color: 'from-[#aebc8d] to-[#535e42]', category: 'Indie pop', audioUrl: '/audio/afterglow.wav', loop: true },
    { id: '2', title: 'Slow Motion', artist: 'Niko June', album: 'Soft Focus', duration: '0:27', color: 'from-[#a77b68] to-[#4a342f]', category: 'Lo-fi', audioUrl: '/audio/slow-motion.wav', loop: true },
    { id: '3', title: 'City Lights', artist: 'The Sundays', album: 'Night Drive', duration: '0:19', color: 'from-[#7889a1] to-[#313a50]', category: 'Electronic', audioUrl: '/audio/city-lights.wav', loop: true },
    { id: '4', title: 'Pahinga', artist: 'Muni', album: 'Tahanan', duration: '0:25', color: 'from-[#c78c66] to-[#604532]', category: 'OPM', audioUrl: '/audio/pahinga.wav', loop: true },
    { id: '5', title: 'Cloud Nine', artist: 'June Bloom', album: 'Little Things', duration: '0:21', color: 'from-[#bb9ebc] to-[#635368]', category: 'Indie pop', audioUrl: '/audio/cloud-nine.wav', loop: true }
  ];
  const tracks = ref<Track[]>(demoTracks);
  const currentTrack = ref<Track>(demoTracks[0]!);
  const isPlaying = ref(false);
  const progress = ref(0);
  const volume = ref(72);
  const audioError = ref<string | null>(null);
  const analyticsError = ref<string | null>(null);
  const audioElement = shallowRef<HTMLAudioElement | null>(null);
  let playbackId: string | null = null;
  let listenedSeconds = 0;
  let lastObservedTime = 0;
  let reportInFlight = false;
  let reportComplete = false;
  let playSource: 'library' | 'album' | 'jam' | 'search' = 'library';
  const isShuffled = ref(false);
  const repeat = ref<'off' | 'all' | 'one'>('off');
  const queue = ref<Track[]>([...demoTracks.slice(1)]);
  const progressLabel = computed(() => {
    const [minutes = 0, remainder = 0] = currentTrack.value.duration.split(':').map(Number);
    const seconds = Math.floor((progress.value / 100) * (minutes * 60 + remainder));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });

  function attachAudio(element: HTMLAudioElement | null): void {
    audioElement.value = element;
    if (!element) return;
    element.volume = volume.value / 100;
    loadCurrentSource();
  }

  function loadCurrentSource(): void {
    const element = audioElement.value;
    const source = currentTrack.value.audioUrl;
    if (!element) return;
    if (!source) {
      element.removeAttribute('src');
      element.load();
      return;
    }
    if (element.getAttribute('src') !== source) {
      element.src = source;
      element.load();
    }
  }

  async function startPlayback(): Promise<void> {
    audioError.value = null;
    if (!currentTrack.value.audioUrl) {
      isPlaying.value = false;
      audioError.value = 'No audio source is available for this track yet';
      return;
    }
    if (!audioElement.value) {
      isPlaying.value = false;
      audioError.value = 'The audio player is not ready yet';
      return;
    }
    loadCurrentSource();
    try {
      await audioElement.value.play();
      isPlaying.value = true;
    } catch (error) {
      isPlaying.value = false;
      audioError.value = error instanceof Error ? error.message : 'Audio could not be played';
    }
  }

  function togglePlayback(): void {
    if (isPlaying.value) {
      audioElement.value?.pause();
      isPlaying.value = false;
      return;
    }
    void startPlayback();
  }

  function playTrack(track: Track, source: 'library' | 'album' | 'jam' | 'search' = 'library'): void {
    currentTrack.value = track;
    playSource = source;
    progress.value = 0;
    resetListenSession();
    loadCurrentSource();
    void startPlayback();
  }

  function toTrack(song: ApiSong): Track {
    const minutes = Math.floor(song.durationSeconds / 60);
    const seconds = String(song.durationSeconds % 60).padStart(2, '0');
    return {
      id: song._id,
      title: song.title,
      artist: song.artist,
      album: song.albumTitle ?? 'Single',
      duration: `${minutes}:${seconds}`,
      color: 'from-[#7b8b9b] to-[#414d5b]',
      category: song.genres[0] ?? 'Music',
      audioUrl: song.audioUrl,
      coverUrl: song.coverUrl,
      providerUrl: song.providerUrl,
      licenseUrl: song.licenseUrl
    };
  }

  function replaceCatalogSongs(songs: ApiSong[]): void {
    tracks.value = songs.map(toTrack);
    queue.value = tracks.value.filter((track) => track.id !== currentTrack.value.id);
  }

  function appendCatalogSongs(songs: ApiSong[]): void {
    const knownIds = new Set(tracks.value.map((track) => track.id));
    const additions = songs.map(toTrack).filter((track) => {
      if (knownIds.has(track.id)) return false;
      knownIds.add(track.id);
      return true;
    });
    tracks.value = [...tracks.value, ...additions];
    queue.value = tracks.value.filter((track) => track.id !== currentTrack.value.id);
  }

  function playLibraryTrack(track: Track): void {
    queue.value = tracks.value.filter((item) => item.id !== track.id);
    playTrack(track, 'search');
  }

  function playApiSong(song: ApiSong): void {
    const track = toTrack(song);
    queue.value = tracks.value.filter((item) => item.id !== track.id);
    playTrack(track, 'search');
  }

  function syncJamTrack(song: ApiSong, status: 'playing' | 'paused', positionSeconds: number): void {
    const track = toTrack(song);
    playSource = 'jam';
    if (currentTrack.value.id !== track.id) {
      currentTrack.value = track;
      resetListenSession();
      loadCurrentSource();
    }
    syncPlaybackState(status, positionSeconds);
  }

  function syncPlaybackState(status: 'playing' | 'paused', positionSeconds: number): void {
    const [minutes = 0, seconds = 0] = currentTrack.value.duration.split(':').map(Number);
    const durationSeconds = minutes * 60 + seconds;
    const position = Math.max(0, Math.min(positionSeconds, durationSeconds));
    progress.value = (position / Math.max(1, durationSeconds)) * 100;
    if (audioElement.value && Number.isFinite(audioElement.value.duration)) {
      audioElement.value.currentTime = position;
    }
    if (status === 'playing' && !isPlaying.value) void startPlayback();
    else if (status === 'paused' && isPlaying.value) {
      audioElement.value?.pause();
      isPlaying.value = false;
    }
  }

  function addToQueue(track: Track): void {
    queue.value = [...queue.value, track];
  }

  function resetListenSession(): void {
    playbackId = /^[a-f\d]{24}$/i.test(currentTrack.value.id) ? crypto.randomUUID() : null;
    listenedSeconds = 0;
    lastObservedTime = audioElement.value?.currentTime ?? 0;
    reportInFlight = false;
    reportComplete = false;
    analyticsError.value = null;
  }

  function next(): void {
    if (!queue.value.length) {
      if (repeat.value === 'all') playTrack(currentTrack.value);
      return;
    }
    const track = isShuffled.value
      ? queue.value[Math.floor(Math.random() * queue.value.length)]!
      : queue.value[0]!;
    queue.value = [...queue.value.filter((item) => item.id !== track.id), currentTrack.value];
    playTrack(track);
  }

  function seek(value: number): void {
    progress.value = Math.max(0, Math.min(100, value));
    if (audioElement.value?.duration) {
      audioElement.value.currentTime = (progress.value / 100) * audioElement.value.duration;
    }
  }

  function setVolume(value: number): void {
    volume.value = Math.max(0, Math.min(100, value));
    if (audioElement.value) audioElement.value.volume = volume.value / 100;
  }

  function syncProgress(): void {
    const element = audioElement.value;
    if (element && Number.isFinite(element.duration) && element.duration > 0) {
      progress.value = (element.currentTime / element.duration) * 100;
      const observedTime = element.currentTime;
      const elapsed = observedTime - lastObservedTime;
      if (!element.paused && elapsed > 0 && elapsed <= 2.5) listenedSeconds += elapsed;
      lastObservedTime = observedTime;
      if (playbackId && !reportComplete && !reportInFlight && listenedSeconds >= 31) {
        reportInFlight = true;
        void recordPlay({
          songId: currentTrack.value.id,
          playbackId,
          listenedSeconds: Math.min(Math.floor(listenedSeconds), Math.floor(element.duration)),
          source: playSource
        }).then(() => {
          reportComplete = true;
          analyticsError.value = null;
        }).catch((error: unknown) => {
          analyticsError.value = error instanceof Error ? error.message : 'Listen history could not be saved';
        }).finally(() => {
          reportInFlight = false;
        });
      }
    }
  }

  function handleEnded(): void {
    if (repeat.value === 'one' && audioElement.value) {
      audioElement.value.currentTime = 0;
      resetListenSession();
      void startPlayback();
      return;
    }
    if (repeat.value === 'off' && queue.value.length === 0) {
      isPlaying.value = false;
      progress.value = 0;
      return;
    }
    next();
  }

  function toggleRepeat(): void {
    repeat.value = repeat.value === 'off' ? 'all' : repeat.value === 'all' ? 'one' : 'off';
  }

  return {
    tracks, currentTrack, isPlaying, progress, volume, audioError, analyticsError, isShuffled, repeat, queue,
    progressLabel, attachAudio, playTrack, next, seek, setVolume, syncProgress, handleEnded,
    togglePlayback, toggleRepeat, playApiSong, replaceCatalogSongs, appendCatalogSongs, playLibraryTrack,
    syncJamTrack, syncPlaybackState, addToQueue
  };
});
