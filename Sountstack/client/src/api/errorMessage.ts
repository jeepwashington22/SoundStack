import axios from 'axios';

export function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ error?: unknown; message?: unknown }>(error)) {
    const message = error.response?.data?.error ?? error.response?.data?.message;
    if (typeof message === 'string') return message;
    if (!error.response) return 'Unable to reach SoundStack. Check your connection and try again.';
  }
  return fallback;
}
