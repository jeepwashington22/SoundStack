<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, watch } from 'vue';
import { Headphones, MessageCircle, UsersRound } from 'lucide-vue-next';
import { RouterView, useRoute, useRouter } from 'vue-router';
import AudioPlayer from '@/components/AudioPlayer.vue';
import Sidebar from '@/components/Sidebar.vue';
import { useSocket, soundStackSocketKey } from '@/composables/useSocket';
import { useAuthStore } from '@/stores/authStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useSocialStore } from '@/stores/socialStore';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const player = usePlayerStore();
const social = useSocialStore();
const realtime = useSocket();
const friendsByActivity = computed(() => [...social.friends].sort((a, b) => {
  const onlineFirst = Number(b.presence.status === 'online') - Number(a.presence.status === 'online');
  return onlineFirst || a.displayName.localeCompare(b.displayName);
}));

provide(soundStackSocketKey, realtime.socket);

function publishPresence(): void {
  if (!auth.isAuthenticated || !realtime.connected.value) return;
  realtime.socket.emit('presence:update', {
    currentSongId: player.currentTrack.id,
    currentTrack: {
      title: player.currentTrack.title,
      artist: player.currentTrack.artist,
      album: player.currentTrack.album || null
    },
    isPlaying: player.isPlaying
  });
}

function openFriend(friendId: string): void {
  void router.push({ name: 'friends', query: { friend: friendId } });
}

function lastSeenLabel(value: string | null): string {
  if (!value) return 'Last seen earlier';
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Last seen earlier';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return 'Last seen just now';
  if (minutes < 60) return `Last seen ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last seen ${hours} hr ago`;
  return `Last seen ${Math.floor(hours / 24)} days ago`;
}

watch(() => auth.accessToken, (token) => {
  if (!token) {
    realtime.disconnect();
    social.friends = [];
    return;
  }
  realtime.connect(token);
  void social.loadFriends().catch((error: unknown) => {
    console.error('Unable to load friend activity', error);
  });
}, { immediate: true });

watch([
  () => player.currentTrack.id,
  () => player.currentTrack.title,
  () => player.currentTrack.artist,
  () => player.currentTrack.album,
  () => player.isPlaying
], publishPresence);
watch(realtime.connected, publishPresence);
watch(() => auth.isAuthenticated, publishPresence);

const handleFriendPresence = (update: Parameters<typeof social.updateFriendPresence>[0]): void => {
  social.updateFriendPresence(update);
};
realtime.socket.on('presence:friend-updated', handleFriendPresence);
onBeforeUnmount(() => {
  realtime.socket.off('presence:friend-updated', handleFriendPresence);
});

onMounted(() => {
  void auth.restoreSession().then(() => {
    if (auth.isAuthenticated && (route.name === 'login' || route.name === 'signup')) {
      void router.replace({ name: 'home' });
    }
  }).catch((error: unknown) => {
    console.error('Unable to restore the SoundStack session', error);
  });
});
</script>

<template>
  <RouterView v-if="route.meta.layout === 'auth' || route.name === 'landing'" />
  <div v-else class="app-shell">
    <Sidebar />
    <RouterView />
    <aside class="activity-panel">
      <div class="activity-heading"><div><p class="eyebrow">YOUR PEOPLE</p><h2>Friend activity</h2></div><RouterLink class="icon-button" :to="{ name: 'friends' }" aria-label="Manage friends"><UsersRound :size="17" /></RouterLink></div>
      <p class="activity-intro">See what your friends are listening to right now.</p>
      <div v-if="auth.isAuthenticated && friendsByActivity.length" class="friend-list">
        <button v-for="friend in friendsByActivity.slice(0, 6)" :key="friend.id" class="friend-card friend-card-button" @click="openFriend(friend.id)">
          <span class="friend-avatar">
            <img v-if="friend.avatarUrl" :src="friend.avatarUrl" :alt="`${friend.displayName} avatar`" />
            <span v-else>{{ friend.displayName.charAt(0).toUpperCase() }}</span>
            <span :class="friend.presence.status === 'online' ? 'online-dot' : 'offline-dot'"></span>
          </span>
          <span class="friend-info">
            <strong>{{ friend.displayName }}</strong>
            <span :class="{ 'last-seen': friend.presence.status === 'offline' }">
              {{ friend.presence.status === 'online' ? (friend.presence.isPlaying ? 'Listening now' : 'Online') : lastSeenLabel(friend.presence.lastSeenAt) }}
            </span>
            <b v-if="friend.presence.currentTrack">{{ friend.presence.currentTrack.title }}</b>
            <small v-if="friend.presence.currentTrack">{{ friend.presence.currentTrack.artist }}<template v-if="friend.presence.currentTrack.album"> · {{ friend.presence.currentTrack.album }}</template></small>
          </span>
          <span v-if="friend.presence.isPlaying" class="sound-bars" aria-label="Playing"><i></i><i></i><i></i></span>
        </button>
      </div>
      <p v-else-if="!auth.isAuthenticated" class="friend-empty">Sign in to find friends and share your listening activity.</p>
      <p v-else-if="social.loading" class="friend-empty">Loading friend activity…</p>
      <p v-else class="friend-empty">No friends yet. Find people to connect with.</p>
      <RouterLink class="friends-link" :to="{ name: 'friends' }"><UsersRound :size="15" /> {{ auth.isAuthenticated ? 'Manage friends' : 'Sign in to find friends' }} <span>→</span></RouterLink>
      <div class="activity-divider"></div>
      <div class="chat-preview-head"><div><p class="eyebrow">SAY HELLO</p><h3>Your messages</h3></div><MessageCircle :size="17" class="chat-heading-icon" /></div>
      <p class="friend-empty">Chat with accepted friends and share music privately.</p>
      <RouterLink class="open-chat" :to="{ name: 'friends', query: { tab: 'messages' } }"><MessageCircle :size="15" /> Open your inbox</RouterLink>
      <div class="side-note"><Headphones :size="16" /><span>Your listening activity is only shared with friends.</span></div>
    </aside>
    <AudioPlayer />
  </div>
</template>
