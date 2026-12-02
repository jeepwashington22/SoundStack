import { Schema, model, type InferSchemaType } from 'mongoose';

const albumSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 1000 },
  coverUrl: { type: String, default: null },
  visibility: { type: String, enum: ['public', 'private'], default: 'private' },
  tracks: [{ type: Schema.Types.ObjectId, ref: 'Song' }]
}, { timestamps: true, versionKey: false });

albumSchema.index({ ownerId: 1, updatedAt: -1 });

export type Album = InferSchemaType<typeof albumSchema>;
export const AlbumModel = model('Album', albumSchema);
