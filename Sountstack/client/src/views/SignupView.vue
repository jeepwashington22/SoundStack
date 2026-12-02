<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { getErrorMessage } from '@/api/errorMessage';
import { useAuthStore } from '@/stores/authStore';

const auth = useAuthStore();
const router = useRouter();
const displayName = ref('');
const username = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const submitting = ref(false);
const error = ref('');

async function submit(): Promise<void> {
  error.value = '';
  if (password.value !== confirmPassword.value) {
    error.value = 'Your passwords do not match.';
    return;
  }
  submitting.value = true;
  try {
    await auth.register({
      displayName: displayName.value.trim(),
      username: username.value.trim(),
      email: email.value.trim(),
      password: password.value
    });
    await router.push({ name: 'home' });
  } catch (requestError) {
    error.value = getErrorMessage(requestError, 'Account creation failed. Please try again.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AuthLayout>
    <p class="eyebrow">YOUR SOUND STARTS HERE</p>
    <h2 class="auth-title">Create your account.</h2>
    <p class="auth-description">A home for the music you love.</p>
    <form class="auth-form" @submit.prevent="submit">
      <label for="signup-name">Your name</label>
      <input id="signup-name" v-model="displayName" type="text" autocomplete="name" placeholder="How should we call you?" maxlength="80" required />
      <label for="signup-username">Username</label>
      <input id="signup-username" v-model="username" type="text" autocomplete="username" placeholder="Choose a username" minlength="3" maxlength="30" pattern="[A-Za-z0-9_]+" required />
      <label for="signup-email">Email address</label>
      <input id="signup-email" v-model="email" type="email" autocomplete="email" placeholder="you@example.com" required />
      <label for="signup-password">Password</label>
      <input id="signup-password" v-model="password" type="password" autocomplete="new-password" placeholder="At least 10 characters" minlength="10" maxlength="128" required />
      <label for="signup-confirm">Confirm password</label>
      <input id="signup-confirm" v-model="confirmPassword" type="password" autocomplete="new-password" placeholder="Enter your password again" minlength="10" maxlength="128" required />
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button class="auth-submit" type="submit" :disabled="submitting">{{ submitting ? 'Creating account…' : 'Create account' }}<span aria-hidden="true">→</span></button>
    </form>
    <p class="auth-switch">Already have an account? <RouterLink to="/login">Sign in</RouterLink></p>
  </AuthLayout>
</template>
