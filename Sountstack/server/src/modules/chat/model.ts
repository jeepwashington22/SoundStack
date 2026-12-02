import { Schema, model, type InferSchemaType } from 'mongoose';

const messageSchema = new Schema({
  conversationId: { type: String, required: true, index: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['text', 'song', 'album'], default: 'text', required: true },
  text: { type: String, default: '', maxlength: 4000 },
  sharedEntityId: { type: Schema.Types.ObjectId, default: null },
  readAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ recipientId: 1, readAt: 1 });

export type Message = InferSchemaType<typeof messageSchema>;
export const MessageModel = model('Message', messageSchema);
