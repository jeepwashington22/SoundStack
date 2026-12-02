import { setServers } from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

interface ServerDescriptionDiagnostic {
  error?: Error | null;
}

interface TopologyDiagnostic {
  servers: Map<string, ServerDescriptionDiagnostic>;
}

function isTopologyDiagnostic(value: unknown): value is TopologyDiagnostic {
  return typeof value === 'object'
    && value !== null
    && 'servers' in value
    && value.servers instanceof Map;
}

function logServerSelectionDetails(error: unknown): void {
  if (typeof error !== 'object' || error === null || !('reason' in error)) return;
  const reason = error.reason;
  if (!isTopologyDiagnostic(reason)) return;

  for (const [address, server] of reason.servers) {
    if (!server.error) {
      console.error(`MongoDB node ${address}: no successful server handshake`);
      continue;
    }

    const message = server.error.message
      .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[redacted MongoDB URI]')
      .slice(0, 300);
    console.error(`MongoDB node ${address}: ${server.error.name}: ${message}`);
  }
}

export async function connectDatabase(): Promise<void> {
  if (env.MONGODB_DNS_SERVERS?.length) {
    setServers(env.MONGODB_DNS_SERVERS);
  }
  try {
    await mongoose.connect(env.MONGODB_URI);
  } catch (error) {
    logServerSelectionDetails(error);
    throw error;
  }
  console.info('Connected to MongoDB');
}
