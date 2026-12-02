import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from './env.js';
import { UserModel } from '../modules/auth/model.js';
import type { ClientToServerEvents, ServerToClientEvents } from '../modules/socket/events.js';
import { registerSocketHandlers } from '../modules/socket/handlers.js';

export function createSocketServer(httpServer: import('node:http').Server) {
  const allowedClientOrigins = env.NODE_ENV === 'development'
    ? [env.CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173']
    : env.CLIENT_ORIGIN;
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: allowedClientOrigins, credentials: true },
    transports: ['websocket', 'polling']
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (typeof token !== 'string' || token.length > 4096) {
      next(new Error('Authentication required'));
      return;
    }
    try {
      const claims = jwt.verify(token, env.JWT_SECRET);
      if (typeof claims === 'string' || typeof claims.sub !== 'string' || !Types.ObjectId.isValid(claims.sub)) {
        next(new Error('Invalid authentication token'));
        return;
      }
      const userId = new Types.ObjectId(claims.sub);
      void UserModel.exists({ _id: userId }).then((user) => {
        if (!user) {
          next(new Error('Account no longer exists'));
          return;
        }
        socket.data.userId = userId;
        next();
      }).catch((error: unknown) => {
        console.error('Socket authentication lookup failed', error);
        next(new Error('Authentication service unavailable'));
      });
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket, socket.data.userId as Types.ObjectId);
  });

  return io;
}

declare module 'socket.io' {
  interface SocketData {
    userId: Types.ObjectId;
  }
}
