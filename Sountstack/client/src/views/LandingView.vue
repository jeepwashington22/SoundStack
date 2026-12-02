<script setup lang="ts">
import {
  ArrowDown,
  ArrowRight,
  Headphones,
  LibraryBig,
  MessageCircle,
  Music2,
  Radio,
  ShieldCheck,
  UsersRound,
  Waves
} from 'lucide-vue-next';
import { RouterLink } from 'vue-router';

const currentYear = new Date().getFullYear();
</script>

<template>
  <main class="landing-page">
    <header class="landing-header">
      <RouterLink class="landing-brand" :to="{ name: 'landing' }" aria-label="SoundStack home">
        <span class="landing-brand-mark"><i></i><i></i><i></i></span>
        <span>sound<span>stack</span></span>
      </RouterLink>
      <nav class="landing-nav" aria-label="Introduction">
        <a href="#overview">Overview</a>
        <a href="#features">Features</a>
        <a href="#about">About</a>
      </nav>
      <div class="landing-actions">
        <RouterLink class="landing-login" to="/login">Sign in</RouterLink>
        <RouterLink class="landing-signup" to="/signup">Create account</RouterLink>
      </div>
    </header>

    <section class="landing-hero">
      <div class="landing-hero-copy">
        <p class="landing-eyebrow"><span class="landing-live-dot"></span> MUSIC, MADE MORE SOCIAL</p>
        <h1>Your music.<br /><em>Your people.</em><br />Your space.</h1>
        <p class="landing-lede">SoundStack brings independent music discovery, personal collections, and friend activity together in one place.</p>
        <div class="landing-hero-actions">
          <RouterLink class="landing-primary-button" :to="{ name: 'home' }">Explore SoundStack <ArrowRight :size="17" /></RouterLink>
          <a class="landing-secondary-link" href="#overview">Get to know us <ArrowDown :size="15" /></a>
        </div>
        <p class="landing-footnote">Jamendo-powered discovery · A personal listening space · Friends in sync</p>
      </div>
      <div class="landing-visual" aria-hidden="true">
        <div class="visual-orbit orbit-one"></div>
        <div class="visual-orbit orbit-two"></div>
        <div class="visual-disc"><span class="disc-center"><Waves :size="28" /></span></div>
        <div class="visual-note note-top"><Music2 :size="15" /><span>Discover sounds</span></div>
        <div class="visual-note note-bottom"><UsersRound :size="15" /><span>Stay connected</span></div>
        <div class="visual-equalizer"><i v-for="bar in 18" :key="bar" :style="{ '--bar': `${12 + ((bar * 17) % 44)}px` }"></i></div>
      </div>
    </section>

    <div class="landing-scroll-cue"><span></span> SCROLL TO EXPLORE</div>

    <section id="overview" class="landing-section overview-section">
      <div class="landing-section-intro">
        <p class="landing-eyebrow">OVERVIEW</p>
        <h2>A better space for the way you listen.</h2>
        <p>Find something new, make a collection your own, then bring friends into the moment.</p>
      </div>
      <div class="overview-grid">
        <article class="overview-card overview-discover">
          <span class="overview-icon"><Music2 :size="19" /></span>
          <p>01 / DISCOVER</p>
          <h3>Independent music, ready to explore.</h3>
          <span>Search and play the Jamendo catalog, browse by mood, and follow the sounds that fit your day.</span>
        </article>
        <article class="overview-card overview-organize">
          <span class="overview-icon"><LibraryBig :size="19" /></span>
          <p>02 / ORGANIZE</p>
          <h3>A library that feels like yours.</h3>
          <span>Build personal collections and keep your music in one familiar listening space.</span>
        </article>
        <article class="overview-card overview-connect">
          <span class="overview-icon"><UsersRound :size="19" /></span>
          <p>03 / CONNECT</p>
          <h3>Listen alongside your people.</h3>
          <span>Add friends, see their activity, and share music in private conversations.</span>
        </article>
      </div>
    </section>

    <section id="features" class="landing-section features-section">
      <div class="landing-section-intro">
        <p class="landing-eyebrow">MADE FOR LISTENING</p>
        <h2>Everything has its place.</h2>
        <p>A focused player and social tools make the experience feel personal without getting in the way.</p>
      </div>
      <div class="feature-list">
        <article class="feature-row">
          <span class="feature-number">01</span>
          <span class="feature-icon"><Headphones :size="20" /></span>
          <div><h3>Stay in control</h3><p>Play, pause, seek, set the volume, and shape the queue from the persistent player.</p></div>
          <ArrowRight :size="17" class="feature-arrow" />
        </article>
        <article class="feature-row">
          <span class="feature-number">02</span>
          <span class="feature-icon"><MessageCircle :size="20" /></span>
          <div><h3>Make it a conversation</h3><p>Message accepted friends, see typing and read status, and share public library music.</p></div>
          <ArrowRight :size="17" class="feature-arrow" />
        </article>
        <article class="feature-row">
          <span class="feature-number">03</span>
          <span class="feature-icon"><Radio :size="20" /></span>
          <div><h3>Keep listening personal</h3><p>Listening activity is shared with accepted friends rather than appearing in an open public feed.</p></div>
          <ArrowRight :size="17" class="feature-arrow" />
        </article>
        <article class="feature-row">
          <span class="feature-number">04</span>
          <span class="feature-icon"><ShieldCheck :size="20" /></span>
          <div><h3>Built around your account</h3><p>Sign in to manage your profile, friend connections, and personal music experience.</p></div>
          <ArrowRight :size="17" class="feature-arrow" />
        </article>
      </div>
      <p class="catalog-note">Music availability and usage rights depend on Jamendo and the license attached to each track.</p>
    </section>

    <section id="about" class="landing-section about-section">
      <div class="about-mark"><span class="landing-brand-mark"><i></i><i></i><i></i></span></div>
      <div class="about-copy">
        <p class="landing-eyebrow">ABOUT SOUNDSTACK</p>
        <h2>Music is better when it brings people together.</h2>
        <p>SoundStack is a music listening platform built around discovery, personal libraries, and connection. Its web client is built with Vue 3 and TypeScript, with an Express and MongoDB backend and Socket.IO for live social features.</p>
        <p>The goal is simple: make it easy to find a sound, keep it close, and share the moment with friends.</p>
        <RouterLink class="about-link" :to="{ name: 'home' }">Enter the listening space <ArrowRight :size="16" /></RouterLink>
      </div>
    </section>

    <section class="landing-cta">
      <div>
        <p class="landing-eyebrow">YOUR NEXT LISTEN STARTS HERE</p>
        <h2>Come find your sound.</h2>
        <p>Explore the catalog or create an account to connect with friends.</p>
      </div>
      <div class="landing-hero-actions">
        <RouterLink class="landing-primary-button" :to="{ name: 'home' }">Explore SoundStack <ArrowRight :size="17" /></RouterLink>
        <RouterLink class="landing-cta-signup" to="/signup">Create account</RouterLink>
      </div>
      <div class="cta-glow"></div>
    </section>

    <footer class="landing-footer">
      <RouterLink class="landing-brand footer-brand" :to="{ name: 'landing' }">
        <span class="landing-brand-mark"><i></i><i></i><i></i></span>
        <span>sound<span>stack</span></span>
      </RouterLink>
      <span>© {{ currentYear }} SoundStack</span>
      <nav aria-label="Footer navigation"><a href="#overview">Overview</a><a href="#features">Features</a><a href="#about">About</a></nav>
    </footer>
  </main>
</template>

<style scoped>
.landing-page{min-height:100vh;overflow:hidden;background:radial-gradient(ellipse at 74% 8%,rgba(145,174,94,.12),transparent 28%),#090c0a;color:#f0f3eb}
.landing-header{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;max-width:1280px;margin:auto;padding:21px clamp(20px,5vw,68px)}
.landing-brand{display:flex;align-items:center;gap:10px;color:#f4f4ed;text-decoration:none;font:800 21px Manrope,sans-serif;letter-spacing:-1.1px}
.landing-brand>span:last-child>span{color:#9da59c;font-weight:500}
.landing-brand-mark{height:20px;display:flex;align-items:center;gap:3px}
.landing-brand-mark i{display:block;width:3px;border-radius:4px;background:#c6f36a}
.landing-brand-mark i:nth-child(1){height:10px}.landing-brand-mark i:nth-child(2){height:19px}.landing-brand-mark i:nth-child(3){height:13px}
.landing-nav,.landing-actions{display:flex;align-items:center;gap:27px}
.landing-nav a,.landing-login{color:#a7afa5;font-size:11px;text-decoration:none;transition:color .18s}
.landing-nav a:hover,.landing-login:hover{color:#d8f39a}
.landing-actions{gap:17px}
.landing-signup,.landing-primary-button{display:inline-flex;align-items:center;justify-content:center;gap:10px;border:0;border-radius:24px;background:#c6f36a;color:#182012;font-size:10px;font-weight:700;text-decoration:none;transition:transform .18s,background .18s}
.landing-signup{padding:10px 15px}
.landing-signup:hover,.landing-primary-button:hover{transform:translateY(-2px);background:#d3fb7c}
.landing-hero{position:relative;display:grid;grid-template-columns:1.04fr .96fr;align-items:center;gap:30px;max-width:1160px;min-height:590px;margin:auto;padding:55px 45px 40px}
.landing-hero-copy{position:relative;z-index:1}
.landing-eyebrow{display:flex;align-items:center;gap:8px;margin:0;color:#aab696;font-size:9px;font-weight:700;letter-spacing:1.7px}
.landing-live-dot{width:7px;height:7px;border-radius:50%;background:#c6f36a;box-shadow:0 0 12px rgba(198,243,106,.55)}
.landing-hero h1{margin:20px 0 16px;font:700 clamp(42px,6.3vw,75px)/1.04 Manrope,sans-serif;letter-spacing:-4px}
.landing-hero h1 em{color:#c6f36a;font-style:normal}
.landing-lede{max-width:470px;margin:0;color:#a0a9a0;font-size:14px;line-height:1.8}
.landing-hero-actions{display:flex;align-items:center;gap:20px;margin-top:27px}
.landing-primary-button{min-height:43px;padding:0 19px}
.landing-secondary-link{display:inline-flex;align-items:center;gap:7px;color:#abb4a8;font-size:10px;text-decoration:none}
.landing-secondary-link:hover{color:#d4f18d}
.landing-footnote{margin:27px 0 0;color:#707b70;font-size:9px;letter-spacing:.2px}
.landing-visual{position:relative;display:grid;place-items:center;min-height:390px}
.visual-orbit{position:absolute;border:1px solid rgba(198,243,106,.12);border-radius:50%;transform:rotate(-25deg)}
.orbit-one{width:370px;height:240px}.orbit-two{width:300px;height:420px;transform:rotate(52deg);border-color:rgba(255,255,255,.07)}
.visual-disc{position:relative;display:grid;place-items:center;width:255px;height:255px;border:1px solid rgba(255,255,255,.15);border-radius:50%;background:repeating-radial-gradient(circle at center,rgba(255,255,255,.035) 0 2px,rgba(0,0,0,.03) 3px 7px),linear-gradient(145deg,#293326,#101510 63%);box-shadow:0 30px 90px rgba(0,0,0,.4),inset 0 0 35px rgba(198,243,106,.08);animation:disc-drift 9s ease-in-out infinite}
.disc-center{display:grid;place-items:center;width:86px;height:86px;border:1px solid rgba(198,243,106,.42);border-radius:50%;background:radial-gradient(circle,#25311b,#111610);color:#c6f36a;box-shadow:0 0 36px rgba(198,243,106,.13)}
.visual-note{position:absolute;z-index:1;display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid rgba(255,255,255,.11);border-radius:24px;background:rgba(21,27,21,.78);box-shadow:0 13px 30px rgba(0,0,0,.24);color:#dbe2d7;font-size:9px;backdrop-filter:blur(12px)}
.visual-note svg{color:#c6f36a}.note-top{top:54px;right:5%}.note-bottom{bottom:47px;left:1%}
.visual-equalizer{position:absolute;right:5%;bottom:74px;display:flex;align-items:center;gap:4px;height:60px;transform:rotate(-7deg)}
.visual-equalizer i{display:block;width:3px;height:var(--bar);border-radius:3px;background:linear-gradient(to top,#70894e,#d5f48d);opacity:.65}
.landing-scroll-cue{display:flex;align-items:center;justify-content:center;gap:9px;margin:0 auto 34px;color:#687368;font-size:8px;font-weight:700;letter-spacing:1.4px}
.landing-scroll-cue span{width:25px;height:1px;background:#c6f36a}
.landing-section{max-width:1110px;margin:auto;padding:90px 35px}
.landing-section-intro{max-width:520px;margin-bottom:32px}
.landing-section-intro h2,.about-copy h2,.landing-cta h2{margin:11px 0 10px;font:600 clamp(26px,3vw,38px)/1.2 Manrope,sans-serif;letter-spacing:-1.1px}
.landing-section-intro>p:last-child,.about-copy>p:not(.landing-eyebrow),.landing-cta>div:first-child>p:last-child{max-width:510px;margin:0;color:#929d92;font-size:12px;line-height:1.75}
.overview-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}
.overview-card{position:relative;min-height:225px;padding:23px;border:1px solid rgba(255,255,255,.07);border-radius:10px;background:linear-gradient(145deg,rgba(255,255,255,.035),rgba(255,255,255,.012));overflow:hidden}
.overview-card:after{position:absolute;right:-40px;bottom:-80px;width:180px;height:180px;border-radius:50%;background:rgba(198,243,106,.04);filter:blur(25px);content:''}
.overview-icon{display:grid;place-items:center;width:38px;height:38px;border:1px solid rgba(198,243,106,.16);border-radius:9px;background:rgba(198,243,106,.08);color:#c6f36a}
.overview-card>p{margin:25px 0 8px;color:#a8b597;font-size:8px;font-weight:700;letter-spacing:1.5px}
.overview-card h3{max-width:240px;margin:0 0 8px;font:600 16px/1.35 Manrope,sans-serif;letter-spacing:-.3px}
.overview-card>span:last-child{display:block;max-width:275px;color:#8e988e;font-size:10px;line-height:1.65}
.features-section{padding-top:55px}
.feature-list{border-top:1px solid rgba(255,255,255,.09)}
.feature-row{display:grid;grid-template-columns:42px 38px 1fr 18px;align-items:center;gap:15px;min-height:86px;border-bottom:1px solid rgba(255,255,255,.075)}
.feature-number{color:#71806e;font-size:9px;font-weight:700}
.feature-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#171e17;color:#c6f36a}
.feature-row h3{margin:0 0 5px;font:600 13px Manrope,sans-serif}
.feature-row p{margin:0;color:#899389;font-size:10px;line-height:1.5}
.feature-arrow{color:#818c80}
.catalog-note{margin:16px 0 0;color:#6f7a70;font-size:9px;line-height:1.6}
.about-section{display:grid;grid-template-columns:.7fr 1.3fr;gap:35px;align-items:start;padding-top:100px;padding-bottom:100px}
.about-mark{display:grid;place-items:center;min-height:185px;border:1px solid rgba(198,243,106,.1);border-radius:12px;background:radial-gradient(circle,rgba(198,243,106,.08),rgba(255,255,255,.01) 68%)}
.about-mark .landing-brand-mark{transform:scale(4)}
.about-copy h2{max-width:540px}
.about-copy>p:not(.landing-eyebrow){margin-top:13px}
.about-link{display:inline-flex;align-items:center;gap:8px;margin-top:20px;color:#c6f36a;font-size:10px;font-weight:600;text-decoration:none}
.about-link:hover{gap:12px}
.landing-cta{position:relative;display:flex;align-items:center;justify-content:space-between;gap:25px;max-width:1040px;margin:0 auto 60px;padding:28px 33px;border:1px solid rgba(198,243,106,.15);border-radius:12px;background:linear-gradient(105deg,rgba(198,243,106,.075),rgba(255,255,255,.018));overflow:hidden}
.landing-cta>div:not(.cta-glow){position:relative;z-index:1}
.landing-cta h2{margin:8px 0;font-size:26px}
.landing-cta>div:first-child>p:last-child{font-size:10px}
.landing-cta .landing-hero-actions{margin-top:0}
.landing-cta-signup{color:#d6ded2;font-size:10px;text-decoration:none}
.landing-cta-signup:hover{color:#c6f36a}
.cta-glow{position:absolute;right:14%;top:-120px;width:230px;height:230px;border-radius:50%;background:rgba(198,243,106,.08);filter:blur(55px)}
.landing-footer{display:flex;align-items:center;justify-content:space-between;gap:20px;max-width:1160px;margin:auto;padding:21px 35px 27px;border-top:1px solid rgba(255,255,255,.07);color:#737e73;font-size:9px}
.footer-brand{font-size:16px}
.footer-brand .landing-brand-mark{transform:scale(.8);transform-origin:left center}
.landing-footer nav{display:flex;gap:18px}.landing-footer nav a{color:#879187;text-decoration:none}.landing-footer nav a:hover{color:#c6f36a}
@keyframes disc-drift{50%{transform:translateY(-8px) rotate(4deg)}}
@media(max-width:800px){.landing-nav{gap:15px}.landing-hero{min-height:520px;padding:45px 28px}.landing-hero h1{font-size:clamp(42px,8vw,65px)}.visual-disc{width:210px;height:210px}.orbit-one{width:300px;height:210px}.orbit-two{height:340px}.landing-visual{min-height:340px}.overview-grid{grid-template-columns:1fr}.overview-card{min-height:190px}.about-section{grid-template-columns:.55fr 1.45fr;gap:22px}.landing-cta{margin-right:20px;margin-left:20px}}
@media(max-width:580px){.landing-header{padding:17px 18px;flex-wrap:wrap;gap:12px}.landing-brand{font-size:18px}.landing-nav{order:3;width:100%;justify-content:center;padding-top:9px;border-top:1px solid rgba(255,255,255,.06)}.landing-actions{gap:11px}.landing-signup{padding:9px 11px;font-size:9px}.landing-hero{grid-template-columns:1fr;gap:2px;min-height:auto;padding:63px 23px 20px}.landing-hero h1{font-size:52px;letter-spacing:-2.7px}.landing-lede{font-size:12px}.landing-hero-actions{gap:13px}.landing-primary-button{min-height:41px;padding:0 14px;font-size:9px}.landing-footnote{font-size:8px;line-height:1.6}.landing-visual{min-height:310px;margin-top:5px}.visual-disc{width:190px;height:190px}.orbit-one{width:270px;height:175px}.orbit-two{width:245px;height:320px}.note-top{top:38px;right:0}.note-bottom{bottom:34px;left:0}.visual-equalizer{right:1%;bottom:59px}.landing-scroll-cue{margin-top:4px}.landing-section{padding:60px 20px}.landing-section-intro h2,.about-copy h2{font-size:28px}.overview-card{min-height:185px;padding:19px}.features-section{padding-top:20px}.feature-row{grid-template-columns:28px 33px 1fr;gap:9px;min-height:90px}.feature-arrow{display:none}.feature-row h3{font-size:12px}.feature-row p{font-size:9px}.about-section{grid-template-columns:1fr;padding-top:60px;padding-bottom:65px}.about-mark{min-height:115px}.about-mark .landing-brand-mark{transform:scale(3)}.landing-cta{align-items:flex-start;flex-direction:column;margin:0 15px 40px;padding:22px 18px}.landing-cta .landing-hero-actions{flex-wrap:wrap}.landing-footer{flex-wrap:wrap;padding:18px 20px 24px}.landing-footer nav{order:3;width:100%;justify-content:center;padding-top:8px}}
@media(prefers-reduced-motion:reduce){.visual-disc{animation:none}.landing-signup,.landing-primary-button,.about-link{transition:none}}
</style>
