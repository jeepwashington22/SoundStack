import { Schema, model, type InferSchemaType } from 'mongoose';

const jamPlaybackSchema = new Schema({
  status: { type: String, enum: ['playing', 'paused'], default: 'paused' },
  positionSeconds: { type: Number, default: 0, min: 0 },
  updatedAt: { type: Date, default: Date.now }
}, { _id: false });

const jamSessionSchema = new Schema({
  code: { type: String, required: true, unique: true, index: true },
  hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  participantIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  queue: [{ type: Schema.Types.ObjectId, ref: 'Song' }],
  currentTrackIndex: { type: Number, default: 0, min: 0 },
  playback: { type: jamPlaybackSchema, default: () => ({}) },
  isActive: { type: Boolean, default: true, index: true }
}, { timestamps: true, versionKey: false });

jamSessionSchema.index({ participantIds: 1, isActive: 1 });

export type JamSession = InferSchemaType<typeof jamSessionSchema>;
export const JamSessionModel = model('JamSession', jamSessionSchema);
