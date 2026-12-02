<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import { requestPasswordReset } from '@/api/auth';
import { getErrorMessage } from '@/api/errorMessage';

const email = ref('');
const submitting = ref(false);
const error = ref('');
const message = ref('');

async function submit(): Promise<void> {
  submitting.value = true;
  error.value = '';
  message.value = '';
  try {
    message.value = await requestPasswordReset(email.value.trim());
  } catch (requestError) {
    error.value = getErrorMessage(requestError, 'We could not request a reset link. Please try again.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AuthLayout>
    <p class="eyebrow">ACCOUNT RECOVERY</p>
    <h2 class="auth-title">Forgot your password?</h2>
    <p class="auth-description">Enter the email linked to your account and we'll send a reset link if it exists.</p>
    <form class="auth-form auth-form-spaced" @submit.prevent="submit">
      <label for="forgot-email">Email address</label>
      <input id="forgot-email" v-model="email" type="email" autocomplete="email" placeholder="you@example.com" required />
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <p v-if="message" class="form-notice" role="status">{{ message }}</p>
      <button class="auth-submit" type="submit" :disabled="submitting">{{ submitting ? 'Sending…' : 'Send reset link' }}<span aria-hidden="true">→</span></button>
    </form>
    <p class="auth-switch"><RouterLink to="/login">← Back to sign in</RouterLink></p>
  </AuthLayout>
</template>
