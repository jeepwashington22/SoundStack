import type { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { z } from 'zod';
import { UserModel } from '../auth/model.js';
import { AlbumModel } from '../albums/model.js';
import { SongModel } from '../music/model.js';
import { FriendshipModel } from '../social/model.js';
import { JamSessionModel } from '../jam/model.js';
import { MessageModel } from '../chat/model.js';
import type { ClientToServerEvents, PlaybackState, ServerToClientEvents, SocketAck } from './events.js';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type AppServer = Server<ClientToServerEvents, ServerToClientEvents>;

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const jamCodeSchema = z.string().regex(/^[A-Z\d]{4,12}$/);
const presenceSchema = z.object({
  currentSongId: z.string().trim().min(1).max(120).nullable(),
  currentTrack: z.object({
    title: z.string().trim().min(1).max(180),
    artist: z.string().trim().min(1).max(120),
    album: z.string().trim().max(180).nullable()
  }).strict().nullable(),
  isPlaying: z.boolean()
}).strict();
const jamJoinSchema = z.object({ code: jamCodeSchema }).strict();
const jamLeaveSchema = z.object({ code: jamCodeSchema }).strict();
const jamCommandSchema = z.object({
  code: jamCodeSchema,
  command: z.enum(['play', 'pause', 'seek', 'skip']),
  positionSeconds: z.number().finite().min(0).optional()
}).strict();
const jamQueueSchema = z.object({ code: jamCodeSchema, songId: objectIdSchema }).strict();
const chatSendSchema = z.discriminatedUnion('kind', [
  z.object({ recipientId: objectIdSchema, kind: z.literal('text'), text: z.string().trim().min(1).max(4000) }).strict(),
  z.object({ recipientId: objectIdSchema, kind: z.enum(['song', 'album']), sharedEntityId: objectIdSchema, text: z.string().trim().max(4000).optional() }).strict()
]);
const chatTypingSchema = z.object({ recipientId: objectIdSchema, isTyping: z.boolean() }).strict();
const chatReadSchema = z.object({ messageIds: z.array(objectIdSchema).min(1).max(100) }).strict();

const roomForUser = (userId: string): string => `user:${userId}`;
const roomForJam = (code: string): string => `jam:${code}`;
const friendIds = async (userId: Types.ObjectId): Promise<string[]> => {
  const links = await FriendshipModel.find({
    status: 'accepted',
    $or: [{ requesterId: userId }, { recipientId: userId }]
  }).select('requesterId recipientId').lean();
  return links.map((link) => String(link.requesterId).toLowerCase() === userId.toHexString()
    ? String(link.recipientId)
    : String(link.requesterId));
};

function playbackState(session: {
  playback?: { status: 'playing' | 'paused'; positionSeconds: number; updatedAt: Date } | null;
  queue?: Types.ObjectId[];
  currentTrackIndex?: number;
}): PlaybackState {
  const playback = session.playback ?? { status: 'paused' as const, positionSeconds: 0, updatedAt: new Date() };
  const currentTrackIndex = session.currentTrackIndex ?? 0;
  return {
    status: playback.status,
    currentTrackId: session.queue?.[currentTrackIndex]?.toString() ?? null,
    currentTrackIndex,
    positionSeconds: playback.positionSeconds,
    updatedAt: playback.updatedAt.toISOString(),
    serverTime: new Date().toISOString()
  };
}

function responseSender<T>(socket: AppSocket, event: string, ack: SocketAck<T>): SocketAck<T> {
  return (result) => {
    if (typeof ack === 'function') {
      ack(result);
      return;
    }
    socket.emit('socket:error', { event, message: 'A response callback is required for this event' });
  };
}

export function registerSocketHandlers(io: AppServer, socket: AppSocket, userId: Types.ObjectId): void {
  const userKey = userId.toHexString();
  socket.join(roomForUser(userKey));

  void (async () => {
    await UserModel.updateOne({ _id: userId }, { $set: { 'presence.status': 'online' } });
    const user = await UserModel.findById(userId).select('presence').lean();
    const isVisible = user?.presence?.visibility !== 'nobody';
    const friends = await friendIds(userId);
    for (const friendId of friends) {
      io.to(roomForUser(friendId)).emit('presence:friend-updated', {
        userId: userKey,
        status: isVisible ? 'online' : 'offline',
        currentSongId: isVisible ? user?.presence?.currentSongId?.toString() ?? null : null,
        currentTrack: isVisible && user?.presence?.currentTrackTitle && user.presence.currentTrackArtist
          ? {
              title: user.presence.currentTrackTitle,
              artist: user.presence.currentTrackArtist,
              album: user.presence.currentTrackAlbum ?? null
            }
          : null,
        isPlaying: isVisible && (user?.presence?.isPlaying ?? false),
        lastSeenAt: isVisible ? null : user?.presence?.lastSeenAt?.toISOString() ?? null
      });
    }
  })().catch((error: unknown) => {
    console.error('Unable to publish user presence', error);
    socket.emit('socket:error', { event: 'presence', message: 'Presence could not be updated' });
  });

  socket.on('presence:update', (payload) => {
    const parsed = presenceSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit('socket:error', { event: 'presence:update', message: 'Invalid presence payload' });
      return;
    }
    void (async () => {
      const currentSongId = parsed.data.currentSongId;
      if (currentSongId && objectIdSchema.safeParse(currentSongId).success
        && !(await SongModel.exists({ _id: currentSongId, visibility: 'public' }))) {
        socket.emit('socket:error', { event: 'presence:update', message: 'Track is not available for friend activity' });
        return;
      }
      await UserModel.updateOne({ _id: userId }, {
        $set: {
          'presence.currentSongId': currentSongId,
          'presence.currentTrackTitle': parsed.data.currentTrack?.title ?? null,
          'presence.currentTrackArtist': parsed.data.currentTrack?.artist ?? null,
          'presence.currentTrackAlbum': parsed.data.currentTrack?.album ?? null,
          'presence.isPlaying': parsed.data.isPlaying
        }
      });
      const user = await UserModel.findById(userId).select('presence.visibility').lean();
      const isVisible = user?.presence?.visibility !== 'nobody';
      const friends = await friendIds(userId);
      for (const friendId of friends) {
        io.to(roomForUser(friendId)).emit('presence:friend-updated', {
          userId: userKey,
          status: isVisible ? 'online' : 'offline',
          currentSongId: isVisible ? currentSongId : null,
          currentTrack: isVisible ? parsed.data.currentTrack : null,
          isPlaying: isVisible && parsed.data.isPlaying,
          lastSeenAt: null
        });
      }
    })().catch((error: unknown) => {
      console.error('Unable to update listening presence', error);
      socket.emit('socket:error', { event: 'presence:update', message: 'Presence update failed' });
    });
  });

  socket.on('jam:join', (payload, ack) => {
    const respond = responseSender(socket, 'jam:join', ack);
    const parsed = jamJoinSchema.safeParse(payload);
    if (!parsed.success) {
      respond({ ok: false, error: 'Invalid jam code' });
      return;
    }
    void (async () => {
      const session = await JamSessionModel.findOne({
        code: parsed.data.code,
        isActive: true,
        $or: [{ hostId: userId }, { participantIds: userId }]
      }).select('playback queue currentTrackIndex').lean();
      if (!session) {
        respond({ ok: false, error: 'Jam not found or you are not invited' });
        return;
      }
      await socket.join(roomForJam(parsed.data.code));
      respond({ ok: true, data: { state: playbackState(session) } });
    })().catch((error: unknown) => {
      console.error('Unable to join jam', error);
      respond({ ok: false, error: 'Unable to join jam' });
    });
  });

  socket.on('jam:leave', (payload) => {
    const parsed = jamLeaveSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit('socket:error', { event: 'jam:leave', message: 'Invalid Jam code' });
      return;
    }
    void socket.leave(roomForJam(parsed.data.code));
  });

  socket.on('jam:command', (payload, ack) => {
    const respond = responseSender(socket, 'jam:command', ack);
    const parsed = jamCommandSchema.safeParse(payload);
    if (!parsed.success || (parsed.data.command === 'seek' && parsed.data.positionSeconds === undefined)) {
      respond({ ok: false, error: 'Invalid playback command' });
      return;
    }
    void (async () => {
      const command = parsed.data;
      const session = await JamSessionModel.findOne({ code: command.code, hostId: userId, isActive: true });
      if (!session) {
        respond({ ok: false, error: 'Only the active jam host can control playback' });
        return;
      }
      if (command.command === 'play' && session.queue.length === 0) {
        respond({ ok: false, error: 'Add a track to the Jam queue before playing' });
        return;
      }
      if (command.command === 'seek') {
        const currentTrackId = session.queue[session.currentTrackIndex];
        const currentSong = currentTrackId
          ? await SongModel.findById(currentTrackId).select('durationSeconds')
          : null;
        if (!currentSong || command.positionSeconds === undefined || command.positionSeconds > currentSong.durationSeconds) {
          respond({ ok: false, error: 'Seek position is outside the current track' });
          return;
        }
      }
      const currentPlayback = session.playback ?? { status: 'paused' as const, positionSeconds: 0, updatedAt: new Date() };
      const positionSeconds = command.command === 'seek'
        ? command.positionSeconds
        : command.command === 'skip'
          ? 0
          : currentPlayback.positionSeconds;
      if (command.command === 'skip') {
        session.currentTrackIndex = Math.min(session.currentTrackIndex + 1, Math.max(session.queue.length - 1, 0));
      }
      session.playback = currentPlayback;
      session.playback.status = command.command === 'play' ? 'playing'
        : command.command === 'pause' ? 'paused' : session.playback.status;
      session.playback.positionSeconds = positionSeconds ?? 0;
      session.playback.updatedAt = new Date();
      await session.save();

      const state = playbackState(session);
      io.to(roomForJam(command.code)).emit('jam:state', { code: command.code, state, actorId: userKey });
      respond({ ok: true, data: { state } });
    })().catch((error: unknown) => {
      console.error('Unable to apply jam command', error);
      respond({ ok: false, error: 'Playback command failed' });
    });
  });

  socket.on('jam:queue:add', (payload, ack) => {
    const respond = responseSender(socket, 'jam:queue:add', ack);
    const parsed = jamQueueSchema.safeParse(payload);
    if (!parsed.success) {
      respond({ ok: false, error: 'Invalid queue item' });
      return;
    }
    void (async () => {
      const song = await SongModel.exists({
        _id: parsed.data.songId,
        visibility: 'public'
      });
      if (!song) {
        respond({ ok: false, error: 'Track is unavailable' });
        return;
      }
      const session = await JamSessionModel.findOneAndUpdate(
        { code: parsed.data.code, isActive: true, $or: [{ hostId: userId }, { participantIds: userId }] },
        { $push: { queue: new Types.ObjectId(parsed.data.songId) } },
        { new: true }
      );
      if (!session) {
        respond({ ok: false, error: 'Jam not found or you are not a participant' });
        return;
      }
      io.to(roomForJam(parsed.data.code)).emit('jam:queue-updated', { code: parsed.data.code, songId: parsed.data.songId, addedBy: userKey });
      respond({ ok: true });
    })().catch((error: unknown) => {
      console.error('Unable to add to jam queue', error);
      respond({ ok: false, error: 'Unable to update jam queue' });
    });
  });

  socket.on('chat:send', (payload, ack) => {
    const respond = responseSender(socket, 'chat:send', ack);
    const parsed = chatSendSchema.safeParse(payload);
    if (!parsed.success) {
      respond({ ok: false, error: 'Invalid message payload' });
      return;
    }
    void (async () => {
      const messageInput = parsed.data;
      const recipientKey = new Types.ObjectId(messageInput.recipientId).toHexString();
      if (recipientKey === userKey) {
        respond({ ok: false, error: 'Invalid chat recipient' });
        return;
      }
      const recipientId = new Types.ObjectId(recipientKey);
      const friendship = await FriendshipModel.exists({
        status: 'accepted',
        $or: [{ requesterId: userId, recipientId }, { requesterId: recipientId, recipientId: userId }]
      });
      if (!friendship) {
        respond({ ok: false, error: 'You can only message accepted friends' });
        return;
      }
      if (messageInput.kind === 'song') {
        const sharedSong = await SongModel.exists({ _id: messageInput.sharedEntityId, visibility: 'public' });
        if (!sharedSong) {
          respond({ ok: false, error: 'Shared track not found' });
          return;
        }
      } else if (messageInput.kind === 'album') {
        const sharedAlbum = await AlbumModel.exists({ _id: messageInput.sharedEntityId, visibility: 'public' });
        if (!sharedAlbum) {
          respond({ ok: false, error: 'Shared album not found' });
          return;
        }
      }
      const sortedIds = [userKey, recipientKey].sort();
      const conversationId = sortedIds.join(':');
      const message = await MessageModel.create({
        conversationId,
        senderId: userId,
        recipientId,
        kind: messageInput.kind,
        text: messageInput.kind === 'text' ? messageInput.text : messageInput.text?.trim() ?? '',
        sharedEntityId: messageInput.kind === 'text' ? null : new Types.ObjectId(messageInput.sharedEntityId)
      });
      const data = {
        messageId: message.id,
        conversationId,
        senderId: userKey,
        recipientId: recipientKey,
        kind: message.kind,
        text: message.text,
        sharedEntityId: message.sharedEntityId?.toString() ?? null,
        createdAt: message.createdAt.toISOString()
      };
      io.to(roomForUser(recipientKey)).emit('chat:message', data);
      socket.emit('chat:message', data);
      respond({ ok: true, data: { messageId: message.id } });
    })().catch((error: unknown) => {
      console.error('Unable to send chat message', error);
      respond({ ok: false, error: 'Message could not be sent' });
    });
  });

  socket.on('chat:typing', (payload) => {
    const parsed = chatTypingSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit('socket:error', { event: 'chat:typing', message: 'Invalid typing payload' });
      return;
    }
    void (async () => {
      const friendship = await FriendshipModel.exists({
        status: 'accepted',
        $or: [
          { requesterId: userId, recipientId: new Types.ObjectId(parsed.data.recipientId) },
          { requesterId: new Types.ObjectId(parsed.data.recipientId), recipientId: userId }
        ]
      });
      if (friendship) {
        const recipientKey = new Types.ObjectId(parsed.data.recipientId).toHexString();
        io.to(roomForUser(recipientKey)).emit('chat:typing', { userId: userKey, isTyping: parsed.data.isTyping });
      }
    })().catch((error: unknown) => console.error('Unable to publish typing state', error));
  });

  socket.on('chat:read', (payload) => {
    const parsed = chatReadSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit('socket:error', { event: 'chat:read', message: 'Invalid read receipt payload' });
      return;
    }
    void (async () => {
      const ids = parsed.data.messageIds.map((id) => new Types.ObjectId(id));
      const readAt = new Date();
      const messages = await MessageModel.find({ _id: { $in: ids }, recipientId: userId, readAt: null })
        .select('_id senderId').lean();
      if (messages.length === 0) return;
      const validIds = messages.map((message) => message._id);
      await MessageModel.updateMany({ _id: { $in: validIds } }, { $set: { readAt } });
      const bySender = new Map<string, string[]>();
      for (const message of messages) {
        const senderId = message.senderId.toString();
        bySender.set(senderId, [...(bySender.get(senderId) ?? []), message._id.toString()]);
      }
      for (const [senderId, idsForSender] of bySender) {
        io.to(roomForUser(senderId)).emit('chat:read', { messageIds: idsForSender, readAt: readAt.toISOString() });
      }
    })().catch((error: unknown) => console.error('Unable to mark messages read', error));
  });

  socket.on('disconnect', () => {
    void (async () => {
      const activeSockets = await io.in(roomForUser(userKey)).fetchSockets();
      if (activeSockets.length > 0) return;
      const lastSeenAt = new Date();
      await UserModel.updateOne({ _id: userId }, {
        $set: {
          'presence.status': 'offline',
          'presence.lastSeenAt': lastSeenAt,
          'presence.currentSongId': null,
          'presence.currentTrackTitle': null,
          'presence.currentTrackArtist': null,
          'presence.currentTrackAlbum': null,
          'presence.isPlaying': false
        }
      });
      const friends = await friendIds(userId);
      for (const friendId of friends) {
        io.to(roomForUser(friendId)).emit('presence:friend-updated', {
          userId: userKey,
          status: 'offline',
          currentSongId: null,
          currentTrack: null,
          isPlaying: false,
          lastSeenAt: lastSeenAt.toISOString()
        });
      }
    })().catch((error: unknown) => console.error('Unable to clear user presence', error));
  });
}

