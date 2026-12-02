<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, Headphones, LoaderCircle, MoreHorizontal, Play, Radio, Search, Sparkles, UsersRound } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { getErrorMessage } from '@/api/errorMessage';
import { searchJamendoCatalog } from '@/api/music';
import { usePlayerStore } from '@/stores/playerStore';
import { useAuthStore } from '@/stores/authStore';

const player = usePlayerStore();
const auth = useAuthStore();
const searchText = ref('');
const activeGenre = ref<string | undefined>();
const catalogTitle = ref('Demo tracks');
const catalogError = ref('');
const catalogLoading = ref(false);
const catalogLoaded = ref(false);
const catalogHasMore = ref(false);
const catalogPage = ref(1);
const categories = [
  { name: 'Indie', genre: 'indie', detail: 'Fresh independent sounds', color: 'from-[#e6bd84] to-[#9a6f53]', icon: '✳' },
  { name: 'Chill', genre: 'lounge', detail: 'A little room to breathe', color: 'from-[#7b8b9b] to-[#414d5b]', icon: '☁' },
  { name: 'Pop', genre: 'pop', detail: 'Songs to sing along to', color: 'from-[#c98668] to-[#744837]', icon: '♫' },
  { name: 'Electronic', genre: 'electronic', detail: 'Find your frequency', color: 'from-[#8380aa] to-[#454362]', icon: '⌁' }
];

async function loadCatalog(append = false): Promise<void> {
  if (catalogLoading.value) return;
  catalogLoading.value = true;
  catalogError.value = '';
  const requestedPage = append ? catalogPage.value + 1 : 1;
  try {
    const result = await searchJamendoCatalog({
      q: searchText.value.trim() || undefined,
      genre: activeGenre.value,
      page: requestedPage,
      limit: 20
    });
    if (append) player.appendCatalogSongs(result.data);
    else player.replaceCatalogSongs(result.data);
    catalogPage.value = requestedPage;
    catalogHasMore.value = result.hasMore;
    catalogLoaded.value = true;
    catalogTitle.value = getCatalogTitle();
  } catch (error) {
    catalogError.value = getErrorMessage(error, 'Jamendo music could not be loaded. Please try again.');
  } finally {
    catalogLoading.value = false;
  }
}

function getCatalogTitle(): string {
  const query = searchText.value.trim();
  if (query) return `Search results for "${query}"`;
  if (activeGenre.value) {
    const category = categories.find((item) => item.genre === activeGenre.value);
    return `${category?.name ?? 'Genre'} on Jamendo`;
  }
  return 'Popular on Jamendo';
}

function searchCatalog(): void {
  activeGenre.value = undefined;
  void loadCatalog();
}

function chooseCategory(category: typeof categories[number]): void {
  searchText.value = '';
  activeGenre.value = category.genre;
  void loadCatalog();
}

onMounted(() => {
  void loadCatalog();
});
</script>

<template>
  <main class="home-content">
    <div class="topbar">
      <div class="history-buttons"><button aria-label="Go back"><ChevronLeft :size="19" /></button><button aria-label="Go forward"><ChevronRight :size="19" /></button></div>
      <div class="topbar-actions"><button class="upgrade-button">Explore Premium</button><template v-if="auth.isAuthenticated"><button class="profile-pill"><span class="avatar avatar-small">{{ auth.user?.displayName.charAt(0).toUpperCase() }}</span><span>{{ auth.user?.displayName }}</span><ChevronRight :size="14" class="rotate-90" /></button></template><template v-else><RouterLink class="auth-top-link" to="/login">Sign in</RouterLink><RouterLink class="auth-top-button" to="/signup">Sign up</RouterLink></template></div>
    </div>
    <section class="welcome-row">
      <div><p class="eyebrow"><span class="live-dot"></span> WEDNESDAY, DECEMBER 2</p><h1>Your sound, <em>your space.</em></h1><p class="welcome-copy">A little music for wherever the day takes you.</p></div>
      <button class="round-arrow" aria-label="See all"><ArrowRight :size="18" /></button>
    </section>
    <form class="catalog-search" role="search" @submit.prevent="searchCatalog">
      <Search :size="17" />
      <input v-model="searchText" aria-label="Search Jamendo music" placeholder="Search songs, artists, or moods" />
      <button type="submit" :disabled="catalogLoading"><LoaderCircle v-if="catalogLoading" :size="16" class="spin" /><Search v-else :size="16" /><span>Search</span></button>
    </form>
    <p v-if="catalogError" class="catalog-error" role="status">{{ catalogError }}</p>
    <section class="quick-grid" aria-label="Featured tracks">
      <button v-for="track in player.tracks.slice(0, 4)" :key="track.id" class="quick-card" @click="player.playLibraryTrack(track)">
        <span class="quick-art" :class="`bg-gradient-to-br ${track.color}`"><img v-if="track.coverUrl" class="cover-art" :src="track.coverUrl" :alt="`${track.title} cover`" /><span v-else class="art-sun"></span></span><strong>{{ track.album }}</strong>
        <span class="quick-play"><Play :size="16" fill="currentColor" /></span>
      </button>
    </section>
    <section class="section-block">
      <div class="section-heading"><div><p class="eyebrow">A GOOD PLACE TO START</p><h2>Picked for your mood</h2></div><button class="text-link">See all <ArrowRight :size="15" /></button></div>
      <div class="mood-grid">
        <button v-for="category in categories" :key="category.name" class="mood-card" @click="chooseCategory(category)">
          <span class="mood-art" :class="`bg-gradient-to-br ${category.color}`"><span>{{ category.icon }}</span></span>
          <span class="mood-copy"><strong>{{ category.name }}</strong><small>{{ category.detail }}</small></span>
          <span class="mood-play"><Play :size="16" fill="currentColor" /></span>
        </button>
      </div>
    </section>
    <section id="catalog" class="section-block recent-block">
      <div class="section-heading"><div><p class="eyebrow">{{ catalogLoaded ? 'JAMENDO CATALOG' : 'SOUNDSTACK DEMO LIBRARY' }}</p><h2>{{ catalogTitle }}</h2></div><a v-if="catalogLoaded" class="text-link jamendo-credit" href="https://www.jamendo.com/" target="_blank" rel="noopener noreferrer">Powered by Jamendo <ArrowRight :size="15" /></a></div>
      <div class="track-list">
        <div v-for="(track, index) in player.tracks" :key="track.id" class="track-row" :class="{ 'track-active': player.currentTrack.id === track.id }" @click="player.playLibraryTrack(track)">
          <span class="track-number">{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="mini-art" :class="`bg-gradient-to-br ${track.color}`"><img v-if="track.coverUrl" class="cover-art" :src="track.coverUrl" :alt="`${track.title} cover`" /><span v-else class="art-sun"></span></span>
          <span class="track-copy"><strong>{{ track.title }}</strong><small>{{ track.artist }} <span class="track-dot">·</span> {{ track.category }} <a v-if="track.providerUrl" :href="track.providerUrl" target="_blank" rel="noopener noreferrer" @click.stop>Jamendo</a><a v-if="track.licenseUrl" :href="track.licenseUrl" target="_blank" rel="noopener noreferrer" @click.stop>License</a></small></span>
          <span class="track-album">{{ track.album }}</span>
          <span class="track-duration">{{ track.duration }}</span>
          <button class="track-more" aria-label="More track options" @click.stop><MoreHorizontal :size="18" /></button>
        </div>
      </div>
      <p v-if="catalogLoaded && player.tracks.length === 0" class="catalog-empty">No tracks matched. Try another artist, song, or genre.</p>
      <button v-if="catalogHasMore" class="load-more-button" :disabled="catalogLoading" @click="loadCatalog(true)">{{ catalogLoading ? 'Loading…' : 'Load more tracks' }}</button>
    </section>
    <section class="bottom-feature">
      <div class="feature-icon"><UsersRound :size="20" /></div>
      <div><p class="eyebrow">BETTER TOGETHER</p><h3>Good music travels.</h3><p>See what your friends are listening to, or start a Jam and press play together.</p></div>
      <button><Radio :size="15" /> Start a Jam <ArrowRight :size="15" /></button>
      <div class="feature-glow"></div>
    </section>
    <footer class="home-footer"><span><Sparkles :size="14" /> Made for the way you listen.</span><span><Clock3 :size="14" /> Your listening, your rules.</span><span><Headphones :size="14" /> SoundStack</span></footer>
  </main>
</template>
