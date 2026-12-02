import { Schema, model, type InferSchemaType } from 'mongoose';

const presenceSchema = new Schema({
  status: { type: String, enum: ['online', 'offline'], default: 'offline' },
  lastSeenAt: { type: Date, default: null },
  currentSongId: { type: String, default: null, maxlength: 120 },
  currentTrackTitle: { type: String, default: null, maxlength: 180 },
  currentTrackArtist: { type: String, default: null, maxlength: 120 },
  currentTrackAlbum: { type: String, default: null, maxlength: 180 },
  isPlaying: { type: Boolean, default: false },
  visibility: { type: String, enum: ['friends', 'nobody'], default: 'friends' }
}, { _id: false });

const userSchema = new Schema({
  displayName: { type: String, required: true, trim: true, maxlength: 80 },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 30 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  avatarUrl: { type: String, default: null },
  bio: { type: String, default: '', maxlength: 240 },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  refreshTokenHash: { type: String, default: null, select: false },
  passwordResetTokenHash: { type: String, default: null, select: false },
  passwordResetExpiresAt: { type: Date, default: null, select: false },
  presence: { type: presenceSchema, default: () => ({}) }
}, { timestamps: true, versionKey: false });

userSchema.index({ 'presence.status': 1 });
userSchema.index(
  { passwordResetTokenHash: 1 },
  { unique: true, partialFilterExpression: { passwordResetTokenHash: { $type: 'string' } } }
);

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
