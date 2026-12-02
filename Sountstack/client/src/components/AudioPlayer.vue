<script setup lang="ts">
import { computed, ref } from 'vue';
import { Heart, ListMusic, Maximize2, Mic2, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-vue-next';
import { useAudioPlayer } from '@/composables/useAudioPlayer';

const audioElement = ref<HTMLAudioElement | null>(null);
const player = useAudioPlayer(audioElement);
const repeatIcon = computed(() => player.repeat === 'one' ? '1' : null);
const playerStatus = computed(() => player.audioError ?? player.analyticsError);
</script>

<template>
  <footer class="audio-player">
    <audio ref="audioElement" :loop="player.currentTrack.loop ?? false" @timeupdate="player.syncProgress()" @ended="player.handleEnded()" @error="player.audioError = 'Audio source could not be loaded'" />
    <div class="now-playing">
      <div class="track-art" :class="`bg-gradient-to-br ${player.currentTrack.color}`"><img v-if="player.currentTrack.coverUrl" class="cover-art" :src="player.currentTrack.coverUrl" :alt="`${player.currentTrack.title} cover`" /><span v-else class="art-sun"></span></div>
      <div class="now-track"><strong>{{ player.currentTrack.title }}</strong><span>{{ player.currentTrack.artist }}</span><a v-if="player.currentTrack.providerUrl" :href="player.currentTrack.providerUrl" target="_blank" rel="noopener noreferrer">Jamendo</a><a v-if="player.currentTrack.licenseUrl" :href="player.currentTrack.licenseUrl" target="_blank" rel="noopener noreferrer">License</a></div>
      <button class="icon-button like-button" aria-label="Like track"><Heart :size="17" /></button>
      <span v-if="playerStatus" class="player-status" role="status">{{ playerStatus }}</span>
    </div>
    <div class="player-controls">
      <div class="control-row">
        <button class="control-button" :class="{ 'control-on': player.isShuffled }" aria-label="Toggle shuffle" @click="player.isShuffled = !player.isShuffled"><Shuffle :size="16" /></button>
        <button class="control-button" aria-label="Previous track" @click="player.progress = 0"><SkipBack :size="18" fill="currentColor" /></button>
        <button class="play-button" :aria-label="player.isPlaying ? 'Pause' : 'Play'" @click="player.togglePlayback()">
          <Pause v-if="player.isPlaying" :size="17" fill="currentColor" />
          <Play v-else :size="17" fill="currentColor" />
        </button>
        <button class="control-button" aria-label="Next track" @click="player.next()"><SkipForward :size="18" fill="currentColor" /></button>
        <button class="control-button" :class="{ 'control-on': player.repeat !== 'off' }" aria-label="Cycle repeat mode" @click="player.toggleRepeat()"><Repeat2 :size="16" /><span v-if="repeatIcon" class="repeat-one">{{ repeatIcon }}</span></button>
      </div>
      <div class="seek-row">
        <span>{{ player.progressLabel }}</span>
        <input :value="player.progress" aria-label="Track position" type="range" min="0" max="100" :style="{ background: `linear-gradient(to right,#c6f36a 0%,#c6f36a ${player.progress}%,#414741 ${player.progress}%,#414741 100%)` }" @input="player.seek(Number(($event.target as HTMLInputElement).value))" />
        <span>{{ player.currentTrack.duration }}</span>
      </div>
    </div>
    <div class="player-extras">
      <button class="control-button" aria-label="Lyrics"><Mic2 :size="17" /></button>
      <button class="control-button" aria-label="Queue"><ListMusic :size="18" /></button>
      <Volume2 :size="17" class="volume-icon" />
      <input :value="player.volume" aria-label="Volume" class="volume-slider" type="range" min="0" max="100" @input="player.setVolume(Number(($event.target as HTMLInputElement).value))" />
      <button class="control-button expand-button" aria-label="Expand player"><Maximize2 :size="16" /></button>
    </div>
  </footer>
</template>
