import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import axios from 'axios';
import * as authApi from '@/api/auth';
import { setAccessToken } from '@/api/http';
import type { AuthUser } from '@/api/auth';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null);
  const accessToken = ref<string | null>(null);
  const isAuthenticated = computed(() => accessToken.value !== null && user.value !== null);
  let sessionGeneration = 0;

  async function login(email: string, password: string): Promise<void> {
    const session = await authApi.login(email, password);
    sessionGeneration += 1;
    user.value = session.user;
    accessToken.value = session.accessToken;
    setAccessToken(session.accessToken);
  }

  async function register(input: { displayName: string; username: string; email: string; password: string }): Promise<void> {
    const session = await authApi.register(input);
    sessionGeneration += 1;
    user.value = session.user;
    accessToken.value = session.accessToken;
    setAccessToken(session.accessToken);
  }

  async function restoreSession(): Promise<void> {
    const generation = sessionGeneration;
    try {
      const token = await authApi.refreshAccessToken();
      if (generation !== sessionGeneration) return;
      setAccessToken(token);
      accessToken.value = token;
      const currentUser = await authApi.getCurrentUser();
      if (generation === sessionGeneration) user.value = currentUser;
    } catch (error) {
      if (generation === sessionGeneration) {
        setAccessToken(null);
        accessToken.value = null;
        user.value = null;
      }
      if (axios.isAxiosError(error) && error.response?.status === 401) return;
      throw error;
    }
  }

  async function logout(): Promise<void> {
    sessionGeneration += 1;
    try {
      if (accessToken.value) await authApi.logout();
    } finally {
      setAccessToken(null);
      accessToken.value = null;
      user.value = null;
    }
  }

  return { user, accessToken, isAuthenticated, login, register, restoreSession, logout };
});
