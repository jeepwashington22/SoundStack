import { onScopeDispose, ref, type InjectionKey } from 'vue';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@/types/socket';

export type SoundStackSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export const soundStackSocketKey: InjectionKey<SoundStackSocket> = Symbol('soundstack-socket');

export function useSocket() {
  const defaultSocketUrl = `${window.location.protocol}//${window.location.hostname}:4000`;
  const socket: SoundStackSocket = io(
    import.meta.env.VITE_SOCKET_URL ?? defaultSocketUrl,
    { autoConnect: false, withCredentials: true }
  );
  const connected = ref(false);
  const lastError = ref<string | null>(null);

  socket.on('connect', () => {
    connected.value = true;
    lastError.value = null;
  });
  socket.on('disconnect', () => {
    connected.value = false;
  });
  socket.on('connect_error', (error: Error) => {
    connected.value = false;
    lastError.value = error.message;
  });
  socket.on('socket:error', (error) => {
    lastError.value = error.message;
  });

  function connect(accessToken: string): void {
    socket.auth = { token: accessToken };
    socket.connect();
  }

  function disconnect(): void {
    socket.disconnect();
    connected.value = false;
  }

  onScopeDispose(disconnect);
  return { socket, connected, lastError, connect, disconnect };
}
