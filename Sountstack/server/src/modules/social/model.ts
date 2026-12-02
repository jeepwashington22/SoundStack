import { Schema, model, type InferSchemaType } from 'mongoose';

const friendshipSchema = new Schema({
  requesterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'accepted', 'declined', 'blocked'], default: 'pending', required: true },
  respondedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

friendshipSchema.index({ requesterId: 1, recipientId: 1 }, { unique: true });
friendshipSchema.index({ recipientId: 1, status: 1 });
friendshipSchema.index({ requesterId: 1, status: 1 });

export type Friendship = InferSchemaType<typeof friendshipSchema>;
export const FriendshipModel = model('Friendship', friendshipSchema);
