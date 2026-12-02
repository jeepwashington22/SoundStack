import { onScopeDispose, ref } from 'vue';
import type { SoundStackSocket } from './useSocket';
import type { PlaybackState } from '@/types/socket';
import { usePlayerStore } from '@/stores/playerStore';
import { fetchSong } from '@/api/music';

export function useJamSync(socket: SoundStackSocket) {
  const player = usePlayerStore();
  const roomCode = ref<string | null>(null);
  const state = ref<PlaybackState | null>(null);
  const lastError = ref<string | null>(null);
  let stateVersion = 0;

  async function applyState(nextState: PlaybackState): Promise<void> {
    const version = ++stateVersion;
    state.value = nextState;
    const elapsedSinceSync = nextState.status === 'playing'
      ? Math.max(0, (Date.now() - new Date(nextState.serverTime).getTime()) / 1000)
      : 0;
    const position = nextState.positionSeconds + elapsedSinceSync;
    try {
      if (nextState.currentTrackId && player.currentTrack.id !== nextState.currentTrackId) {
        const song = await fetchSong(nextState.currentTrackId);
        if (version !== stateVersion) return;
        player.syncJamTrack(song, nextState.status, position);
      } else {
        player.syncPlaybackState(nextState.status, position);
      }
      lastError.value = null;
    } catch (error) {
      lastError.value = error instanceof Error ? error.message : 'Jam state could not be synchronized';
    }
  }

  function handleState(payload: { code: string; state: PlaybackState }): void {
    if (payload.code === roomCode.value) void applyState(payload.state);
  }

  function handleQueueUpdate(payload: { code: string; songId: string }): void {
    if (payload.code !== roomCode.value) return;
    void fetchSong(payload.songId).then((song) => {
      player.addToQueue({
        id: song._id,
        title: song.title,
        artist: song.artist,
        album: song.albumTitle ?? 'Single',
        duration: `${Math.floor(song.durationSeconds / 60)}:${String(song.durationSeconds % 60).padStart(2, '0')}`,
        color: 'from-[#7b8b9b] to-[#414d5b]',
        category: song.genres[0] ?? 'Music',
        audioUrl: song.audioUrl
      });
    }).catch((error: unknown) => {
      lastError.value = error instanceof Error ? error.message : 'Jam queue update could not be loaded';
    });
  }

  socket.on('jam:state', handleState);
  socket.on('jam:queue-updated', handleQueueUpdate);

  function join(code: string): Promise<void> {
    return new Promise((resolve, reject) => {
      socket.emit('jam:join', { code }, (result) => {
        if (!result.ok) {
          reject(new Error(result.error));
          return;
        }
        roomCode.value = code;
        void applyState(result.data.state);
        resolve();
      });
    });
  }

  function command(command: 'play' | 'pause' | 'seek' | 'skip', positionSeconds?: number): void {
    if (!roomCode.value) throw new Error('Join a Jam before sending playback commands');
    socket.emit('jam:command', { code: roomCode.value, command, positionSeconds }, (result) => {
      if (result.ok) applyState(result.data.state);
    });
  }

  function leave(): void {
    if (roomCode.value) socket.emit('jam:leave', { code: roomCode.value });
    roomCode.value = null;
    state.value = null;
    stateVersion += 1;
  }

  onScopeDispose(() => {
    leave();
    socket.off('jam:state', handleState);
    socket.off('jam:queue-updated', handleQueueUpdate);
  });

  return { roomCode, state, lastError, join, command, leave };
}

function parseDuration(duration: string): number {
  const [minutes, seconds] = duration.split(':').map(Number);
  const result = (minutes ?? 0) * 60 + (seconds ?? 0);
  return result > 0 ? result : 1;
}
