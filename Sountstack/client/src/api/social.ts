import { http } from './http';

export interface Friend {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  presence: {
    status: 'online' | 'offline';
    currentSongId: string | null;
    lastSeenAt: string | null;
    isPlaying: boolean;
    currentTrack: { title: string; artist: string; album: string | null } | null;
  };
}

export interface Person {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

export interface PopulatedRequestUser {
  _id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

export interface FriendRequest {
  _id: string;
  requesterId: PopulatedRequestUser | string;
  recipientId: PopulatedRequestUser | string;
  status: 'pending';
  createdAt: string;
}

function populatedUser(value: PopulatedRequestUser | string): Person | null {
  return typeof value === 'string' ? null : {
    id: value._id,
    displayName: value.displayName,
    username: value.username,
    avatarUrl: value.avatarUrl
  };
}

export async function fetchFriends(): Promise<Friend[]> {
  const { data } = await http.get<{ data: Friend[] }>('/social/friends');
  return data.data;
}

export async function searchPeople(query: string): Promise<Person[]> {
  const { data } = await http.get<{ data: Person[] }>('/social/users', { params: { q: query } });
  return data.data;
}

export async function sendFriendRequest(recipientId: string): Promise<void> {
  await http.post('/social/requests', { recipientId });
}

export async function acceptFriendRequest(requestId: string): Promise<void> {
  await http.post(`/social/requests/${requestId}/accept`);
}

export async function fetchIncomingFriendRequests(): Promise<FriendRequest[]> {
  const { data } = await http.get<{ data: FriendRequest[] }>('/social/requests');
  return data.data;
}

export async function fetchOutgoingFriendRequests(): Promise<FriendRequest[]> {
  const { data } = await http.get<{ data: FriendRequest[] }>('/social/requests/outgoing');
  return data.data;
}

export async function declineFriendRequest(requestId: string): Promise<void> {
  await http.post(`/social/requests/${requestId}/decline`);
}

export async function cancelFriendRequest(requestId: string): Promise<void> {
  await http.delete(`/social/requests/${requestId}`);
}

export async function removeFriend(friendId: string): Promise<void> {
  await http.delete(`/social/friends/${friendId}`);
}

export function getIncomingRequester(request: FriendRequest): Person | null {
  return populatedUser(request.requesterId);
}

export function getOutgoingRecipient(request: FriendRequest): Person | null {
  return populatedUser(request.recipientId);
}
