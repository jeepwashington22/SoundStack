export type SocketAck<T = undefined> = (result:
  | (T extends undefined ? { ok: true; data?: never } : { ok: true; data: T })
  | { ok: false; error: string }
) => void;

export interface PlaybackState {
  status: 'playing' | 'paused';
  currentTrackId: string | null;
  currentTrackIndex: number;
  positionSeconds: number;
  updatedAt: string;
  serverTime: string;
}

export interface SocketError {
  event: string;
  message: string;
}

export interface ClientToServerEvents {
  'presence:update': (payload: {
    currentSongId: string | null;
    currentTrack: { title: string; artist: string; album: string | null } | null;
    isPlaying: boolean;
  }) => void;
  'jam:join': (payload: { code: string }, ack: SocketAck<{ state: PlaybackState }>) => void;
  'jam:leave': (payload: { code: string }) => void;
  'jam:command': (payload: { code: string; command: 'play' | 'pause' | 'seek' | 'skip'; positionSeconds?: number }, ack: SocketAck<{ state: PlaybackState }>) => void;
  'jam:queue:add': (payload: { code: string; songId: string }, ack: SocketAck) => void;
  'chat:send': (payload: { recipientId: string; kind: 'text' | 'song' | 'album'; text?: string; sharedEntityId?: string }, ack: SocketAck<{ messageId: string }>) => void;
  'chat:typing': (payload: { recipientId: string; isTyping: boolean }) => void;
  'chat:read': (payload: { messageIds: string[] }) => void;
}

export interface ServerToClientEvents {
  'presence:friend-updated': (payload: {
    userId: string;
    status: 'online' | 'offline';
    currentSongId: string | null;
    currentTrack: { title: string; artist: string; album: string | null } | null;
    isPlaying: boolean;
    lastSeenAt: string | null;
  }) => void;
  'jam:state': (payload: { code: string; state: PlaybackState; actorId: string }) => void;
  'jam:queue-updated': (payload: { code: string; songId: string; addedBy: string }) => void;
  'chat:message': (payload: { messageId: string; conversationId: string; senderId: string; recipientId: string; kind: 'text' | 'song' | 'album'; text: string; sharedEntityId: string | null; createdAt: string }) => void;
  'chat:typing': (payload: { userId: string; isTyping: boolean }) => void;
  'chat:read': (payload: { messageIds: string[]; readAt: string }) => void;
  'socket:error': (payload: SocketError) => void;
}
