import { Schema, model, type InferSchemaType } from 'mongoose';

const playHistorySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  songId: { type: Schema.Types.ObjectId, ref: 'Song', required: true },
  playbackId: { type: String, required: true, maxlength: 64 },
  listenedSeconds: { type: Number, required: true, min: 31 },
  playedAt: { type: Date, required: true, default: Date.now },
  source: { type: String, enum: ['library', 'album', 'jam', 'search'], default: 'library' }
}, { timestamps: true, versionKey: false });

playHistorySchema.index({ userId: 1, playedAt: -1 });
playHistorySchema.index({ songId: 1, playedAt: -1 });
playHistorySchema.index({ userId: 1, playbackId: 1 }, { unique: true });

export type PlayHistory = InferSchemaType<typeof playHistorySchema>;
export const PlayHistoryModel = model('PlayHistory', playHistorySchema);
