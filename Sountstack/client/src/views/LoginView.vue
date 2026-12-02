<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { getErrorMessage } from '@/api/errorMessage';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const email = ref('');
const password = ref('');
const submitting = ref(false);
const error = ref('');
const resetNotice = computed(() => route.query.reset === '1');

async function submit(): Promise<void> {
  submitting.value = true;
  error.value = '';
  try {
    await auth.login(email.value, password.value);
    await router.push({ name: 'home' });
  } catch (requestError) {
    error.value = getErrorMessage(requestError, 'Sign in failed. Please try again.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AuthLayout>
    <p class="eyebrow">WELCOME BACK</p>
    <h2 class="auth-title">Sign in to your sound.</h2>
    <p class="auth-description">Pick up right where the music left you.</p>
    <p v-if="resetNotice" class="form-notice" role="status">Your password has been updated. Sign in with your new password.</p>
    <form class="auth-form" @submit.prevent="submit">
      <label for="login-email">Email address</label>
      <input id="login-email" v-model="email" type="email" autocomplete="email" placeholder="you@example.com" required />
      <div class="auth-label-row"><label for="login-password">Password</label><RouterLink to="/forgot-password">Forgot password?</RouterLink></div>
      <input id="login-password" v-model="password" type="password" autocomplete="current-password" placeholder="Your password" required />
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button class="auth-submit" type="submit" :disabled="submitting">{{ submitting ? 'Signing in…' : 'Sign in' }}<span aria-hidden="true">→</span></button>
    </form>
    <p class="auth-switch">New to SoundStack? <RouterLink to="/signup">Create an account</RouterLink></p>
  </AuthLayout>
</template>
