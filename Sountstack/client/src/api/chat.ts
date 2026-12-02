import { http } from './http';

export interface ChatMessage {
  _id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  kind: 'text' | 'song' | 'album';
  text: string;
  sharedEntityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export async function fetchMessages(friendId: string, before?: string, limit = 50): Promise<ChatMessage[]> {
  const { data } = await http.get<{ data: ChatMessage[] }>(`/chat/${friendId}`, {
    params: { before, limit }
  });
  return data.data;
}
