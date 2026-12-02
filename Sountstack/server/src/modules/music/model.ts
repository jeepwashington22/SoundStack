import { Schema, model, type InferSchemaType } from 'mongoose';

const songSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  artist: { type: String, required: true, trim: true, maxlength: 120 },
  albumTitle: { type: String, default: null, trim: true },
  genres: { type: [String], default: [], index: true },
  durationSeconds: { type: Number, required: true, min: 1 },
  coverUrl: { type: String, default: null },
  audioUrl: { type: String, required: true },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  visibility: { type: String, enum: ['public', 'private'], default: 'public' },
  isPlatformTrack: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });

songSchema.index({ title: 'text', artist: 'text', genres: 'text' });

export type Song = InferSchemaType<typeof songSchema>;
export const SongModel = model('Song', songSchema);
