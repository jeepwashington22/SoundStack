import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Friend, FriendRequest, Person } from '@/api/social';
import { fetchFriends, fetchIncomingFriendRequests, fetchOutgoingFriendRequests, searchPeople } from '@/api/social';

export const useSocialStore = defineStore('social', () => {
  const friends = ref<Friend[]>([]);
  const incomingRequests = ref<FriendRequest[]>([]);
  const outgoingRequests = ref<FriendRequest[]>([]);
  const people = ref<Person[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function loadFriends(): Promise<void> {
    loading.value = true;
    error.value = null;
    try {
      friends.value = await fetchFriends();
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Unable to load friends';
      throw cause;
    } finally {
      loading.value = false;
    }
  }

  async function loadRequests(): Promise<void> {
    const [incoming, outgoing] = await Promise.all([
      fetchIncomingFriendRequests(),
      fetchOutgoingFriendRequests()
    ]);
    incomingRequests.value = incoming;
    outgoingRequests.value = outgoing;
  }

  async function searchUsers(query: string): Promise<void> {
    people.value = await searchPeople(query);
  }

  function updateFriendPresence(update: {
    userId: string;
    status: 'online' | 'offline';
    currentSongId: string | null;
    currentTrack: { title: string; artist: string; album: string | null } | null;
    isPlaying: boolean;
    lastSeenAt: string | null;
  }): void {
    const friend = friends.value.find((item) => item.id === update.userId);
    if (!friend) return;
    friend.presence = {
      status: update.status,
      currentSongId: update.currentSongId,
      lastSeenAt: update.lastSeenAt,
      currentTrack: update.currentTrack,
      isPlaying: update.isPlaying
    };
  }

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    people,
    loading,
    error,
    loadFriends,
    loadRequests,
    searchUsers,
    updateFriendPresence
  };
});
