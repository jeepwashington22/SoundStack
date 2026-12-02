<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { resetPassword } from '@/api/auth';
import { getErrorMessage } from '@/api/errorMessage';

const route = useRoute();
const router = useRouter();
const token = computed(() => new URLSearchParams(route.hash.slice(1)).get('token') ?? '');
const password = ref('');
const confirmPassword = ref('');
const submitting = ref(false);
const error = ref('');

async function submit(): Promise<void> {
  error.value = '';
  if (!token.value) {
    error.value = 'This reset link is invalid. Request a new one to continue.';
    return;
  }
  if (password.value !== confirmPassword.value) {
    error.value = 'Your passwords do not match.';
    return;
  }
  submitting.value = true;
  try {
    await resetPassword(token.value, password.value);
    await router.push({ name: 'login', query: { reset: '1' } });
  } catch (requestError) {
    error.value = getErrorMessage(requestError, 'We could not reset your password. Request a new link and try again.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AuthLayout>
    <p class="eyebrow">ONE LAST STEP</p>
    <h2 class="auth-title">Choose a new password.</h2>
    <p class="auth-description">Make it at least 10 characters and keep it somewhere safe.</p>
    <form class="auth-form auth-form-spaced" @submit.prevent="submit">
      <label for="reset-password">New password</label>
      <input id="reset-password" v-model="password" type="password" autocomplete="new-password" placeholder="At least 10 characters" minlength="10" maxlength="128" required />
      <label for="reset-confirm">Confirm new password</label>
      <input id="reset-confirm" v-model="confirmPassword" type="password" autocomplete="new-password" placeholder="Enter it again" minlength="10" maxlength="128" required />
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button class="auth-submit" type="submit" :disabled="submitting || !token">{{ submitting ? 'Updating password…' : 'Update password' }}<span aria-hidden="true">→</span></button>
    </form>
    <p class="auth-switch"><RouterLink to="/forgot-password">Request a fresh reset link</RouterLink></p>
  </AuthLayout>
</template>
