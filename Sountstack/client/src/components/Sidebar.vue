<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Headphones, Home, LogOut, Search, UsersRound } from 'lucide-vue-next';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { getErrorMessage } from '@/api/errorMessage';
import { useAuthStore } from '@/stores/authStore';
import { useLibraryStore } from '@/stores/libraryStore';

const auth = useAuthStore();
const library = useLibraryStore();
const route = useRoute();
const router = useRouter();
const logoutError = ref('');
const ownAlbums = computed(() => library.albums.filter((album) => album.ownerId === auth.user?.id));

watch(() => auth.accessToken, (token) => {
  if (!token) {
    library.albums = [];
    library.error = null;
    return;
  }
  void library.loadAlbums().catch((error: unknown) => {
    console.error('Unable to load account albums', error);
  });
}, { immediate: true });

async function signOut(): Promise<void> {
  logoutError.value = '';
  try {
    await auth.logout();
    await router.push({ name: 'login' });
  } catch (error) {
    logoutError.value = getErrorMessage(error, 'Could not sign out. Please try again.');
  }
}
</script>

<template>
  <aside class="sidebar">
    <RouterLink class="brand" :to="{ name: 'landing' }" aria-label="SoundStack home">
      <span class="brand-mark"><span></span><span></span><span></span></span>
      <span>sound<span class="brand-light">stack</span></span>
    </RouterLink>
    <nav class="main-nav" aria-label="Main navigation">
      <RouterLink class="nav-link" :class="{ active: route.name === 'home' }" :to="{ name: 'home' }"><Home :size="19" /> Home</RouterLink>
      <RouterLink class="nav-link" :class="{ active: route.name === 'friends' }" :to="{ name: 'friends' }"><UsersRound :size="19" /> Friends & messages</RouterLink>
      <RouterLink class="nav-link" :to="{ name: 'home', hash: '#catalog' }"><Search :size="19" /> Explore music</RouterLink>
    </nav>
    <div class="library-heading">
      <span>Your albums</span>
    </div>
    <div class="side-playlists">
      <span v-if="library.albumsLoading" class="sidebar-album-state">Loading albums…</span>
      <span v-else-if="!auth.isAuthenticated" class="sidebar-album-state">Sign in to see your albums</span>
      <span v-else-if="library.error" class="sidebar-album-state sidebar-album-error">{{ library.error }}</span>
      <span v-else-if="!ownAlbums.length" class="sidebar-album-state">Your albums will appear here</span>
      <span v-for="album in ownAlbums.slice(0, 8)" :key="album._id" class="sidebar-album-name" :title="album.title">{{ album.title }}</span>
    </div>
    <div class="sidebar-bottom">
      <div class="jam-chip"><span class="live-dot"></span><span><b>Listen together</b><small>Start a Jam session</small></span><Headphones :size="17" /></div>
      <div class="profile-row">
        <div class="avatar avatar-you">{{ auth.user?.displayName.charAt(0).toUpperCase() ?? 'G' }}</div>
        <span><b>{{ auth.user?.displayName ?? 'Guest listener' }}</b><small>{{ auth.user ? `@${auth.user.username}` : 'Sign in to sync your account' }}</small></span>
        <button v-if="auth.isAuthenticated" class="icon-button profile-logout" aria-label="Sign out" title="Sign out" @click="signOut"><LogOut :size="15" /></button>
        <RouterLink v-else class="profile-sign-in" to="/login">Sign in</RouterLink>
      </div>
      <p v-if="logoutError" class="sidebar-auth-error" role="alert">{{ logoutError }}</p>
    </div>
  </aside>
</template>
