<script setup lang="ts">
import { Headphones, Music2, UsersRound } from 'lucide-vue-next';
</script>

<template>
  <div class="auth-page">
    <aside class="auth-showcase">
      <RouterLink class="auth-brand" to="/">
        <span class="brand-mark"><span></span><span></span><span></span></span>
        <span>soundstack<span class="brand-light">.</span></span>
      </RouterLink>
      <div class="auth-showcase-copy">
        <p class="eyebrow"><span class="live-dot"></span> YOUR MUSIC, YOUR PEOPLE</p>
        <h1>Find your next<br /><em>favorite feeling.</em></h1>
        <p>Make room for the music you love, and share the moments that move you.</p>
      </div>
      <div class="auth-showcase-cards" aria-hidden="true">
        <div class="auth-showcase-card auth-showcase-card-main">
          <span class="auth-art"><Music2 :size="25" /></span>
          <span><strong>Explore independent music</strong><small>Find sounds across genres</small></span>
          <Headphones :size="17" class="auth-card-icon" />
        </div>
        <div class="auth-showcase-card auth-showcase-card-small">
          <span class="auth-mini-avatar"><UsersRound :size="15" /></span>
          <span><strong>Friend activity</strong><small>Share what you're listening to</small></span>
          <UsersRound :size="15" class="auth-card-icon" />
        </div>
      </div>
      <div class="auth-showcase-glow"></div>
    </aside>
    <main class="auth-main">
      <RouterLink class="auth-mobile-brand" to="/">
        <span class="brand-mark"><span></span><span></span><span></span></span>
        <span>soundstack<span class="brand-light">.</span></span>
      </RouterLink>
      <section class="auth-card">
        <slot />
      </section>
      <p class="auth-legal">Your account details are protected. Never share your password.</p>
    </main>
  </div>
</template>
