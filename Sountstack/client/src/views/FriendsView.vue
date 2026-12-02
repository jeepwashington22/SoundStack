<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter, type LocationQueryRaw } from 'vue-router';
import { ArrowLeft, Check, LoaderCircle, MessageCircle, Music2, Search, Send, UserMinus, UserPlus, Users, X } from 'lucide-vue-next';
import { getErrorMessage } from '@/api/errorMessage';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  getIncomingRequester,
  getOutgoingRecipient,
  removeFriend,
  sendFriendRequest,
  type Friend,
  type Person
} from '@/api/social';
import { fetchMessages, type ChatMessage } from '@/api/chat';
import { fetchAlbum, fetchAlbums, fetchSong, searchSongs, type ApiAlbum, type ApiSong } from '@/api/music';
import { soundStackSocketKey } from '@/composables/useSocket';
import { useAuthStore } from '@/stores/authStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useSocialStore } from '@/stores/socialStore';
import type { ServerToClientEvents } from '@/types/socket';

type SocialTab = 'people' | 'requests' | 'messages';
interface SharedCard {
  title: string;
  subtitle: string;
  coverUrl: string | null;
}

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const social = useSocialStore();
const player = usePlayerStore();
const socket = inject(soundStackSocketKey, () => {
  throw new Error('Friend messaging requires the application socket');
}, true);

const activeTab = computed<SocialTab>(() => {
  if (route.query.tab === 'requests' || route.query.tab === 'messages') return route.query.tab;
  return 'people';
});
const searchQuery = ref('');
const searchSubmitted = ref(false);
const searchLoading = ref(false);
const busyAction = ref('');
const pageError = ref('');
const pageNotice = ref('');
const messages = ref<ChatMessage[]>([]);
const messagesLoading = ref(false);
const composerText = ref('');
const typingFriendId = ref<string | null>(null);
const chatError = ref('');
const chatScroll = ref<HTMLElement | null>(null);
const shareChoice = ref('');
const shareSongs = ref<ApiSong[]>([]);
const shareAlbums = ref<ApiAlbum[]>([]);
const sharedCards = ref<Record<string, SharedCard>>({});
const selectedFriendId = computed(() => typeof route.query.friend === 'string' ? route.query.friend : '');
const selectedFriend = computed(() => social.friends.find((friend) => friend.id === selectedFriendId.value) ?? null);
let conversationLoadGeneration = 0;
let typingTimer: ReturnType<typeof setTimeout> | undefined;

const shareOptions = computed(() => [
  ...shareSongs.value.map((song) => ({
    value: `song:${song._id}`,
    label: `Track · ${song.title} — ${song.artist}`
  })),
  ...shareAlbums.value.filter((album) => album.visibility === 'public').map((album) => ({
    value: `album:${album._id}`,
    label: `Album · ${album.title}`
  }))
]);

function requestPersonStatus(personId: string): 'friend' | 'incoming' | 'outgoing' | 'none' {
  if (social.friends.some((friend) => friend.id === personId)) return 'friend';
  if (social.incomingRequests.some((request) => getIncomingRequester(request)?.id === personId)) return 'incoming';
  if (social.outgoingRequests.some((request) => getOutgoingRecipient(request)?.id === personId)) return 'outgoing';
  return 'none';
}

async function refreshSocialData(): Promise<void> {
  pageError.value = '';
  try {
    await Promise.all([social.loadFriends(), social.loadRequests()]);
  } catch (error) {
    pageError.value = getErrorMessage(error, 'Friend information could not be loaded.');
  }
}

async function searchUsers(): Promise<void> {
  const query = searchQuery.value.trim().replace(/^@/, '');
  searchSubmitted.value = true;
  pageError.value = '';
  if (query.length < 2) {
    social.people = [];
    pageError.value = 'Enter at least 2 characters to search.';
    return;
  }
  searchLoading.value = true;
  try {
    await social.searchUsers(query);
  } catch (error) {
    social.people = [];
    pageError.value = getErrorMessage(error, 'People search failed. Please try again.');
  } finally {
    searchLoading.value = false;
  }
}

async function performAction(actionKey: string, operation: () => Promise<void>, notice: string): Promise<void> {
  busyAction.value = actionKey;
  pageError.value = '';
  pageNotice.value = '';
  try {
    await operation();
    await refreshSocialData();
    pageNotice.value = notice;
  } catch (error) {
    pageError.value = getErrorMessage(error, 'That friend action could not be completed.');
  } finally {
    busyAction.value = '';
  }
}

function chooseTab(tab: SocialTab): void {
  const query: LocationQueryRaw = { ...route.query, tab };
  if (tab !== 'messages') delete query.friend;
  void router.replace({ name: 'friends', query });
}

function openConversation(friendId: string): void {
  void router.replace({ name: 'friends', query: { tab: 'messages', friend: friendId } });
}

function addFriend(person: Person): void {
  void performAction(`add:${person.id}`, () => sendFriendRequest(person.id), `Friend request sent to @${person.username}.`);
}

function acceptRequest(requestId: string): void {
  void performAction(`accept:${requestId}`, () => acceptFriendRequest(requestId), 'Friend request accepted.');
}

function declineRequest(requestId: string): void {
  void performAction(`decline:${requestId}`, () => declineFriendRequest(requestId), 'Friend request declined.');
}

function cancelRequest(requestId: string): void {
  void performAction(`cancel:${requestId}`, () => cancelFriendRequest(requestId), 'Friend request cancelled.');
}

function unfriend(friend: Friend): void {
  if (!window.confirm(`Remove ${friend.displayName} from your friends?`)) return;
  void performAction(`remove:${friend.id}`, () => removeFriend(friend.id), `${friend.displayName} was removed from your friends.`);
  if (selectedFriendId.value === friend.id) {
    void router.replace({ name: 'friends', query: { tab: 'messages' } });
  }
}

function normalizedSocketMessage(event: {
  messageId: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  kind: ChatMessage['kind'];
  text: string;
  sharedEntityId: string | null;
  createdAt: string;
}): ChatMessage {
  return {
    _id: event.messageId,
    conversationId: event.conversationId,
    senderId: event.senderId,
    recipientId: event.recipientId,
    kind: event.kind,
    text: event.text,
    sharedEntityId: event.sharedEntityId,
    readAt: null,
    createdAt: event.createdAt
  };
}

function addMessage(message: ChatMessage): void {
  if (messages.value.some((item) => item._id === message._id)) return;
  messages.value = [...messages.value, message].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (message.kind !== 'text') void loadSharedCard(message);
  void nextTick(() => {
    if (chatScroll.value) chatScroll.value.scrollTop = chatScroll.value.scrollHeight;
  });
}

function markMessagesRead(messageIds: string[]): void {
  if (!messageIds.length || !socket.connected) return;
  const readAt = new Date().toISOString();
  socket.emit('chat:read', { messageIds });
  const ids = new Set(messageIds);
  messages.value = messages.value.map((message) => ids.has(message._id) ? { ...message, readAt } : message);
}

async function loadConversation(friendId: string): Promise<void> {
  const generation = ++conversationLoadGeneration;
  if (!friendId) {
    messages.value = [];
    messagesLoading.value = false;
    return;
  }
  messagesLoading.value = true;
  chatError.value = '';
  try {
    const history = await fetchMessages(friendId);
    if (generation !== conversationLoadGeneration) return;
    messages.value = history;
    for (const message of history) {
      if (message.kind !== 'text') void loadSharedCard(message);
    }
    const unreadIds = history
      .filter((message) => message.senderId === friendId && message.recipientId === auth.user?.id && !message.readAt)
      .map((message) => message._id);
    markMessagesRead(unreadIds);
    await nextTick();
    if (chatScroll.value) chatScroll.value.scrollTop = chatScroll.value.scrollHeight;
  } catch (error) {
    if (generation === conversationLoadGeneration) {
      messages.value = [];
      chatError.value = getErrorMessage(error, 'Conversation could not be loaded.');
    }
  } finally {
    if (generation === conversationLoadGeneration) messagesLoading.value = false;
  }
}

function onSocketMessage(event: Parameters<ServerToClientEvents['chat:message']>[0]): void {
  const currentUserId = auth.user?.id;
  if (!currentUserId || !selectedFriendId.value) return;
  const belongsToConversation =
    (event.senderId === currentUserId && event.recipientId === selectedFriendId.value)
    || (event.senderId === selectedFriendId.value && event.recipientId === currentUserId);
  if (!belongsToConversation) return;
  const message = normalizedSocketMessage(event);
  addMessage(message);
  if (message.recipientId === currentUserId) markMessagesRead([message._id]);
}

function onTyping(event: { userId: string; isTyping: boolean }): void {
  if (event.userId === selectedFriendId.value) typingFriendId.value = event.isTyping ? event.userId : null;
}

function onRead(event: { messageIds: string[]; readAt: string }): void {
  const readIds = new Set(event.messageIds);
  messages.value = messages.value.map((message) => readIds.has(message._id)
    ? { ...message, readAt: event.readAt }
    : message);
}

function sendTyping(isTyping: boolean): void {
  if (!selectedFriendId.value || !socket.connected) return;
  socket.emit('chat:typing', { recipientId: selectedFriendId.value, isTyping });
}

function handleComposerInput(): void {
  if (!composerText.value.trim()) {
    if (typingTimer) clearTimeout(typingTimer);
    sendTyping(false);
    return;
  }
  sendTyping(true);
  if (typingTimer) clearTimeout(typingTimer);
  typingTimer = setTimeout(() => sendTyping(false), 1500);
}

function sendMessage(): void {
  const text = composerText.value.trim();
  const recipientId = selectedFriendId.value;
  chatError.value = '';
  if (!text || !recipientId) return;
  if (!socket.connected) {
    chatError.value = 'Messaging is offline. Reconnect and try again.';
    return;
  }
  socket.emit('chat:send', { recipientId, kind: 'text', text }, (result) => {
    if (!result.ok) {
      chatError.value = result.error;
      return;
    }
    composerText.value = '';
    sendTyping(false);
  });
}

function sendSharedItem(): void {
  const [kind, sharedEntityId] = shareChoice.value.split(':');
  const recipientId = selectedFriendId.value;
  chatError.value = '';
  if (!recipientId || (kind !== 'song' && kind !== 'album') || !sharedEntityId) return;
  if (!socket.connected) {
    chatError.value = 'Messaging is offline. Reconnect and try again.';
    return;
  }
  socket.emit('chat:send', { recipientId, kind, sharedEntityId }, (result) => {
    if (!result.ok) chatError.value = result.error;
    else shareChoice.value = '';
  });
}

function cardKey(message: ChatMessage): string {
  return `${message.kind}:${message.sharedEntityId ?? ''}`;
}

async function loadSharedCard(message: ChatMessage): Promise<void> {
  if (!message.sharedEntityId || message.kind === 'text') return;
  const key = cardKey(message);
  if (sharedCards.value[key]) return;
  try {
    if (message.kind === 'song') {
      const song = await fetchSong(message.sharedEntityId);
      sharedCards.value[key] = { title: song.title, subtitle: song.artist, coverUrl: song.coverUrl };
    } else {
      const album = await fetchAlbum(message.sharedEntityId);
      sharedCards.value[key] = {
        title: album.title,
        subtitle: album.description || 'Shared album',
        coverUrl: album.coverUrl
      };
    }
  } catch (error) {
    sharedCards.value[key] = {
      title: message.kind === 'song' ? 'Shared track unavailable' : 'Shared album unavailable',
      subtitle: getErrorMessage(error, 'This item could not be loaded.'),
      coverUrl: null
    };
  }
}

async function playSharedItem(message: ChatMessage): Promise<void> {
  if (!message.sharedEntityId) return;
  try {
    if (message.kind === 'song') {
      player.playApiSong(await fetchSong(message.sharedEntityId));
      return;
    }
    if (message.kind === 'album') {
      const album = await fetchAlbum(message.sharedEntityId);
      const firstTrack = Array.isArray(album.tracks)
        ? album.tracks.find((track): track is ApiSong => typeof track !== 'string')
        : undefined;
      if (firstTrack) player.playApiSong(firstTrack);
      else chatError.value = 'This album does not have any playable tracks yet.';
    }
  } catch (error) {
    chatError.value = getErrorMessage(error, 'This shared item is no longer available.');
  }
}

function formatMessageTime(value: string): string {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

watch([selectedFriendId, () => auth.isAuthenticated], ([friendId, isAuthenticated]) => {
  typingFriendId.value = null;
  composerText.value = '';
  shareChoice.value = '';
  if (isAuthenticated) void loadConversation(friendId);
  else {
    messages.value = [];
    messagesLoading.value = false;
  }
}, { immediate: true });

watch([activeTab, () => auth.isAuthenticated], ([tab, isAuthenticated]) => {
  if (tab === 'messages' && isAuthenticated && !shareOptions.value.length) {
    void Promise.all([searchSongs({ limit: 30 }), fetchAlbums()])
      .then(([songPage, albums]) => {
        shareSongs.value = songPage.data;
        shareAlbums.value = albums;
      })
      .catch((error: unknown) => {
        pageError.value = getErrorMessage(error, 'Shareable music could not be loaded.');
      });
  }
}, { immediate: true });

watch(() => auth.accessToken, (token) => {
  if (token) void refreshSocialData();
}, { immediate: true });

socket.on('chat:message', onSocketMessage);
socket.on('chat:typing', onTyping);
socket.on('chat:read', onRead);

onBeforeUnmount(() => {
  socket.off('chat:message', onSocketMessage);
  socket.off('chat:typing', onTyping);
  socket.off('chat:read', onRead);
  if (typingTimer) clearTimeout(typingTimer);
  sendTyping(false);
});
</script>

<template>
  <main class="social-page">
    <header class="social-header">
      <div>
        <p class="social-kicker">LISTEN TOGETHER</p>
        <h1>Your people</h1>
        <p class="social-subtitle">Find friends, share music, and stay in sync.</p>
      </div>
      <div class="social-account" v-if="auth.user">
        <span class="social-user-avatar">{{ auth.user.displayName.charAt(0).toUpperCase() }}</span>
        <span><strong>{{ auth.user.displayName }}</strong><small>@{{ auth.user.username }}</small></span>
      </div>
    </header>

    <div v-if="!auth.isAuthenticated" class="social-signin">
      <Users :size="28" />
      <h2>Sign in to find your people</h2>
      <p>Friend requests, listening activity, and private messages are tied to your account.</p>
      <RouterLink to="/login">Sign in</RouterLink>
    </div>

    <template v-else>
      <nav class="social-tabs" aria-label="Friend center">
        <button :class="{ active: activeTab === 'people' }" @click="chooseTab('people')"><Search :size="16" /> Find people</button>
        <button :class="{ active: activeTab === 'requests' }" @click="chooseTab('requests')"><UserPlus :size="16" /> Requests <span v-if="social.incomingRequests.length" class="social-count">{{ social.incomingRequests.length }}</span></button>
        <button :class="{ active: activeTab === 'messages' }" @click="chooseTab('messages')"><MessageCircle :size="16" /> Messages</button>
      </nav>

      <p v-if="pageError" class="social-alert" role="alert">{{ pageError }}</p>
      <p v-if="pageNotice" class="social-notice" role="status">{{ pageNotice }}</p>

      <section v-if="activeTab === 'people'" class="social-section">
        <div class="social-section-heading">
          <div><h2>Find friends</h2><p>Search by name or username to send a friend request.</p></div>
          <span class="social-count-label">{{ social.friends.length }} friends</span>
        </div>
        <form class="people-search" @submit.prevent="searchUsers">
          <Search :size="18" />
          <input v-model="searchQuery" minlength="2" maxlength="40" placeholder="Search people by name or @username" aria-label="Search people" />
          <button type="submit" :disabled="searchLoading">
            <LoaderCircle v-if="searchLoading" :size="16" class="social-spin" />
            <Search v-else :size="16" />
            Search
          </button>
        </form>

        <div v-if="searchSubmitted" class="people-results">
          <p v-if="searchLoading" class="social-empty">Searching people…</p>
          <p v-else-if="!social.people.length && !pageError" class="social-empty">No people found. Try another name or username.</p>
          <article v-for="person in social.people" :key="person.id" class="person-card">
            <div class="person-avatar">
              <img v-if="person.avatarUrl" :src="person.avatarUrl" :alt="`${person.displayName} avatar`" />
              <span v-else>{{ person.displayName.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="person-details"><strong>{{ person.displayName }}</strong><small>@{{ person.username }}</small></div>
            <template v-if="requestPersonStatus(person.id) === 'none'">
              <button class="social-action primary" :disabled="busyAction === `add:${person.id}`" @click="addFriend(person)"><UserPlus :size="15" /> Add friend</button>
            </template>
            <button v-else-if="requestPersonStatus(person.id) === 'incoming'" class="social-action" @click="chooseTab('requests')"><Check :size="15" /> Respond</button>
            <span v-else class="social-status">{{ requestPersonStatus(person.id) === 'friend' ? 'Friends' : 'Request sent' }}</span>
          </article>
        </div>

        <div class="social-section-heading friends-heading">
          <div><h2>Your friends</h2><p>Choose a friend to open your conversation.</p></div>
        </div>
        <div v-if="social.loading && !social.friends.length" class="social-empty">Loading friends…</div>
        <div v-else-if="!social.friends.length" class="social-empty">Your friend list is empty for now. Search above to get started.</div>
        <article v-for="friend in social.friends" :key="friend.id" class="person-card friend-result">
          <div class="person-avatar">
            <img v-if="friend.avatarUrl" :src="friend.avatarUrl" :alt="`${friend.displayName} avatar`" />
            <span v-else>{{ friend.displayName.charAt(0).toUpperCase() }}</span>
          </div>
          <div class="person-details">
            <strong>{{ friend.displayName }}</strong>
            <small>@{{ friend.username }} · {{ friend.presence.status }}</small>
          </div>
          <button class="social-action" @click="openConversation(friend.id)"><MessageCircle :size="15" /> Message</button>
          <button class="social-icon-action" :aria-label="`Remove ${friend.displayName}`" title="Remove friend" @click="unfriend(friend)"><UserMinus :size="16" /></button>
        </article>
      </section>

      <section v-else-if="activeTab === 'requests'" class="social-section">
        <div class="social-section-heading">
          <div><h2>Friend requests</h2><p>Accept requests to unlock private messages and listening activity.</p></div>
          <button class="social-refresh" @click="refreshSocialData"><LoaderCircle v-if="social.loading" :size="15" class="social-spin" /><span v-else>Refresh</span></button>
        </div>
        <h3 class="request-subheading">Received</h3>
        <div v-if="!social.incomingRequests.length" class="social-empty">No incoming requests right now.</div>
        <article v-for="request in social.incomingRequests" :key="request._id" class="person-card">
          <template v-if="getIncomingRequester(request)">
            <div class="person-avatar">
              <img v-if="getIncomingRequester(request)?.avatarUrl" :src="getIncomingRequester(request)?.avatarUrl ?? undefined" alt="" />
              <span v-else>{{ getIncomingRequester(request)?.displayName.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="person-details"><strong>{{ getIncomingRequester(request)?.displayName }}</strong><small>@{{ getIncomingRequester(request)?.username }}</small></div>
            <button class="social-action primary" :disabled="busyAction === `accept:${request._id}`" @click="acceptRequest(request._id)"><Check :size="15" /> Accept</button>
            <button class="social-icon-action" :disabled="busyAction === `decline:${request._id}`" :aria-label="`Decline request from ${getIncomingRequester(request)?.displayName}`" title="Decline" @click="declineRequest(request._id)"><X :size="16" /></button>
          </template>
        </article>

        <h3 class="request-subheading outgoing-heading">Sent</h3>
        <div v-if="!social.outgoingRequests.length" class="social-empty">You have no pending outgoing requests.</div>
        <article v-for="request in social.outgoingRequests" :key="request._id" class="person-card">
          <template v-if="getOutgoingRecipient(request)">
            <div class="person-avatar">
              <img v-if="getOutgoingRecipient(request)?.avatarUrl" :src="getOutgoingRecipient(request)?.avatarUrl ?? undefined" alt="" />
              <span v-else>{{ getOutgoingRecipient(request)?.displayName.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="person-details"><strong>{{ getOutgoingRecipient(request)?.displayName }}</strong><small>@{{ getOutgoingRecipient(request)?.username }}</small></div>
            <span class="social-status">Request pending</span>
            <button class="social-icon-action" :disabled="busyAction === `cancel:${request._id}`" :aria-label="`Cancel request to ${getOutgoingRecipient(request)?.displayName}`" title="Cancel request" @click="cancelRequest(request._id)"><X :size="16" /></button>
          </template>
        </article>
      </section>

      <section v-else class="social-section message-section">
        <div v-if="!selectedFriend" class="inbox-layout">
          <div class="inbox-heading"><h2>Your messages</h2><p>Choose an accepted friend to start a conversation.</p></div>
          <div v-if="!social.friends.length" class="social-empty">Add a friend first to start messaging.</div>
          <button v-for="friend in social.friends" :key="friend.id" class="person-card inbox-friend" @click="openConversation(friend.id)">
            <div class="person-avatar">
              <img v-if="friend.avatarUrl" :src="friend.avatarUrl" :alt="`${friend.displayName} avatar`" />
              <span v-else>{{ friend.displayName.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="person-details"><strong>{{ friend.displayName }}</strong><small>@{{ friend.username }}</small></div>
            <MessageCircle :size="17" />
          </button>
        </div>
        <div v-else class="conversation">
          <header class="conversation-header">
            <button class="social-back" aria-label="Back to messages" @click="router.replace({ name: 'friends', query: { tab: 'messages' } })"><ArrowLeft :size="17" /></button>
            <div class="person-avatar small-avatar">
              <img v-if="selectedFriend.avatarUrl" :src="selectedFriend.avatarUrl" :alt="`${selectedFriend.displayName} avatar`" />
              <span v-else>{{ selectedFriend.displayName.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="person-details"><strong>{{ selectedFriend.displayName }}</strong><small>@{{ selectedFriend.username }} · {{ selectedFriend.presence.status }}</small></div>
          </header>

          <div ref="chatScroll" class="conversation-messages" aria-live="polite">
            <p v-if="messagesLoading" class="social-empty">Loading messages…</p>
            <p v-else-if="!messages.length" class="social-empty">Say hello and share a song or album.</p>
            <article v-for="message in messages" :key="message._id" class="chat-message" :class="{ mine: message.senderId === auth.user?.id }">
              <div v-if="message.kind !== 'text'" class="shared-item" role="button" tabindex="0" @click="playSharedItem(message)" @keydown.enter="playSharedItem(message)">
                <img v-if="sharedCards[cardKey(message)]?.coverUrl" :src="sharedCards[cardKey(message)]?.coverUrl ?? undefined" alt="" />
                <span v-else class="shared-art"><Music2 :size="18" /></span>
                <span><strong>{{ sharedCards[cardKey(message)]?.title ?? (message.kind === 'song' ? 'Shared track' : 'Shared album') }}</strong><small>{{ sharedCards[cardKey(message)]?.subtitle ?? 'Loading shared item…' }}</small></span>
                <Music2 :size="16" class="shared-play" />
              </div>
              <p v-if="message.text" class="chat-message-text">{{ message.text }}</p>
              <footer><time>{{ formatMessageTime(message.createdAt) }}</time><span v-if="message.senderId === auth.user?.id && message.readAt">Read</span></footer>
            </article>
            <p v-if="typingFriendId === selectedFriend.id" class="typing-indicator">{{ selectedFriend.displayName }} is typing…</p>
          </div>

          <p v-if="chatError" class="chat-alert" role="alert">{{ chatError }}</p>
          <div class="share-composer">
            <select v-model="shareChoice" aria-label="Choose a song or public album to share">
              <option value="">Share a song or public album</option>
              <option v-for="option in shareOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <button :disabled="!shareChoice" @click="sendSharedItem">Share</button>
          </div>
          <form class="message-composer" @submit.prevent="sendMessage">
            <input v-model="composerText" maxlength="4000" placeholder="Write a message…" aria-label="Write a message" @input="handleComposerInput" @blur="sendTyping(false)" />
            <button type="submit" :disabled="!composerText.trim()" aria-label="Send message"><Send :size="17" /></button>
          </form>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.social-page{grid-row:1;min-width:0;overflow-y:auto;padding:35px clamp(20px,4vw,48px) 40px;color:#eef1e8;scrollbar-width:thin;scrollbar-color:#303830 transparent}
.social-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:27px}
.social-kicker{margin:0;color:#a8b391;font-size:10px;font-weight:700;letter-spacing:1.6px}
.social-header h1{margin:8px 0 5px;font:700 clamp(25px,3vw,34px) Manrope,sans-serif;letter-spacing:-1.3px}
.social-subtitle,.social-section-heading p,.inbox-heading p{margin:0;color:#8f988f;font-size:12px}
.social-account{display:flex;align-items:center;gap:10px;padding:8px 12px;border:1px solid rgba(255,255,255,.07);border-radius:24px;background:#141916}
.social-account strong,.social-account small{display:block}.social-account strong{font-size:11px}.social-account small{margin-top:3px;color:#929b90;font-size:9px}
.social-user-avatar,.person-avatar{display:grid;place-items:center;overflow:hidden;border-radius:50%;background:linear-gradient(145deg,#85956e,#3b4937);color:white;font-weight:700}
.social-user-avatar{width:30px;height:30px;font-size:11px}
.social-tabs{display:flex;gap:8px;margin-bottom:22px;border-bottom:1px solid rgba(255,255,255,.08)}
.social-tabs button{position:relative;display:flex;align-items:center;gap:8px;padding:11px 12px;border:0;background:transparent;color:#929b92;font-size:11px}
.social-tabs button.active{color:#d8f39a}.social-tabs button.active:after{position:absolute;right:9px;bottom:-1px;left:9px;height:2px;background:#c6f36a;content:''}
.social-count{display:inline-grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:rgba(198,243,106,.16);color:#c6f36a;font-size:9px}
.social-count-label{color:#909990;font-size:10px}
.social-section{max-width:880px}
.social-section-heading{display:flex;align-items:flex-end;justify-content:space-between;margin:9px 0 17px}
.social-section-heading h2,.inbox-heading h2{margin:0 0 5px;font:600 19px Manrope,sans-serif;letter-spacing:-.4px}
.social-section-heading p,.inbox-heading p{font-size:10px}
.people-search{display:flex;align-items:center;gap:10px;padding:8px 9px 8px 13px;border:1px solid rgba(255,255,255,.09);border-radius:8px;background:#131815;color:#97a093}
.people-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#edf0e9;font-size:12px}
.people-search input::placeholder{color:#737d74}
.people-search button,.social-action,.social-refresh{display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid rgba(255,255,255,.1);border-radius:6px;background:#1b211c;color:#c5cec2;font-size:10px}
.people-search button{padding:9px 12px}.people-search button:disabled,.social-action:disabled{opacity:.55;cursor:wait}
.people-results{margin:12px 0 28px}
.person-card{display:flex;align-items:center;gap:12px;min-height:62px;padding:10px 12px;border:1px solid rgba(255,255,255,.06);border-radius:8px;background:rgba(18,23,20,.75)}
.person-card+.person-card{margin-top:8px}
.person-avatar{width:37px;height:37px;flex-shrink:0;font-size:12px}
.person-avatar img,.friend-avatar img{width:100%;height:100%;object-fit:cover}
.person-details{min-width:0;flex:1}.person-details strong,.person-details small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.person-details strong{font-size:11px;font-weight:600}.person-details small{margin-top:4px;color:#8b958c;font-size:9px}
.social-action{padding:8px 10px;white-space:nowrap}.social-action.primary{border-color:rgba(198,243,106,.25);background:rgba(198,243,106,.12);color:#d4f18d}
.social-status{color:#a1aa9f;font-size:10px;white-space:nowrap}
.social-icon-action{display:grid;place-items:center;width:31px;height:31px;border:1px solid transparent;border-radius:50%;background:transparent;color:#8d978d}.social-icon-action:hover{border-color:rgba(255,255,255,.1);background:#222923;color:#ffb5a8}
.friends-heading{margin-top:27px}
.social-empty{padding:16px 3px;color:#858f86;font-size:11px}
.social-alert,.chat-alert{margin:0 0 14px;padding:10px 12px;border:1px solid rgba(255,128,112,.2);border-radius:6px;background:rgba(255,128,112,.06);color:#ffb5a8;font-size:10px}
.social-notice{margin:0 0 14px;color:#c6f36a;font-size:10px}
.social-refresh{padding:8px 11px;background:transparent}
.request-subheading{margin:22px 0 8px;color:#dfe4da;font-size:11px;font-weight:600}
.outgoing-heading{margin-top:29px}
.social-signin{max-width:420px;margin:12vh auto 0;padding:36px 25px;text-align:center;border:1px solid rgba(255,255,255,.07);border-radius:13px;background:rgba(19,24,20,.85)}
.social-signin>svg{color:#c6f36a}.social-signin h2{margin:12px 0 8px;font:600 18px Manrope,sans-serif}.social-signin p{color:#929a91;font-size:11px;line-height:1.6}.social-signin a{display:inline-block;margin-top:12px;padding:9px 18px;border-radius:20px;background:#c6f36a;color:#151a12;font-size:10px;font-weight:700;text-decoration:none}
.message-section{max-width:920px}
.inbox-layout{max-width:680px}
.inbox-heading{margin-bottom:19px}
.inbox-friend{width:100%;text-align:left;color:#c6f36a}
.conversation{display:flex;flex-direction:column;height:min(690px,calc(100vh - 245px));min-height:400px;border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(15,19,16,.72);overflow:hidden}
.conversation-header{display:flex;align-items:center;gap:11px;padding:12px 15px;border-bottom:1px solid rgba(255,255,255,.07)}
.social-back{display:grid;place-items:center;width:30px;height:30px;margin-right:2px;border:0;border-radius:50%;background:transparent;color:#aab3a9}.social-back:hover{background:#242b24}
.small-avatar{width:32px;height:32px}
.conversation-messages{display:flex;flex:1;flex-direction:column;gap:10px;overflow-y:auto;padding:18px 16px}
.chat-message{max-width:min(76%,520px);align-self:flex-start;padding:9px 11px 6px;border:1px solid rgba(255,255,255,.06);border-radius:11px 11px 11px 3px;background:#1a201b}
.chat-message.mine{align-self:flex-end;border-color:rgba(198,243,106,.12);border-radius:11px 11px 3px 11px;background:#222b20}
.chat-message-text{margin:0;color:#e5e9e1;font-size:11px;line-height:1.5;overflow-wrap:anywhere}
.chat-message footer{display:flex;justify-content:flex-end;gap:7px;margin-top:5px;color:#7f897f;font-size:8px}
.chat-message footer span{color:#c6f36a}
.shared-item{display:flex;align-items:center;gap:9px;min-width:230px;max-width:360px;cursor:pointer}
.shared-item>img,.shared-art{width:40px;height:40px;flex-shrink:0;border-radius:5px;object-fit:cover}
.shared-art{display:grid;place-items:center;background:linear-gradient(145deg,#78876d,#354132);color:#d1ef91}
.shared-item>span:nth-child(2){min-width:0;flex:1}.shared-item strong,.shared-item small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.shared-item strong{font-size:10px}.shared-item small{margin-top:4px;color:#929b91;font-size:8px}
.shared-play{color:#c6f36a}
.typing-indicator{align-self:flex-start;margin:0;color:#b9c3b4;font-size:9px;font-style:italic}
.share-composer{display:flex;gap:8px;padding:10px 12px 0}
.share-composer select{flex:1;min-width:0;padding:8px;border:1px solid rgba(255,255,255,.08);border-radius:6px;background:#121714;color:#b6c0b3;font-size:9px}
.share-composer button{padding:7px 12px;border:0;border-radius:6px;background:rgba(198,243,106,.14);color:#d3f18f;font-size:9px}.share-composer button:disabled{opacity:.45}
.message-composer{display:flex;gap:8px;padding:10px 12px 12px}
.message-composer input{flex:1;min-width:0;padding:10px 12px;border:1px solid rgba(255,255,255,.08);border-radius:20px;outline:0;background:#111613;color:#edf0e9;font-size:10px}
.message-composer input:focus{border-color:rgba(198,243,106,.35)}
.message-composer button{display:grid;place-items:center;width:37px;height:37px;border:0;border-radius:50%;background:#c6f36a;color:#182012}.message-composer button:disabled{opacity:.45}
.chat-alert{margin:8px 12px 0}
.social-spin{animation:social-spin .9s linear infinite}
@keyframes social-spin{to{transform:rotate(360deg)}}
@media(max-width:650px){.social-page{padding:23px 15px 25px}.social-account{padding:5px}.social-account>span:nth-child(2){display:none}.social-tabs{gap:0}.social-tabs button{flex:1;justify-content:center;padding:11px 4px;font-size:9px}.social-section-heading{align-items:flex-start;gap:10px}.person-card{gap:8px;padding:9px}.person-avatar{width:33px;height:33px}.social-action{gap:5px;padding:7px;font-size:9px}.social-icon-action{width:28px;height:28px}.conversation{height:calc(100dvh - 270px);min-height:300px}.chat-message{max-width:88%}.shared-item{min-width:190px}.people-search{gap:7px}.people-search button{padding:8px}.social-count-label{display:none}}
</style>
