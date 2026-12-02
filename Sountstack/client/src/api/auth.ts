import { http } from './http';

export interface AuthUser {
  id: string;
  displayName: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  bio: string;
}

interface AuthResponse {
  data: {
    user?: AuthUser;
    accessToken: string;
  };
}

export async function login(email: string, password: string): Promise<{ user: AuthUser; accessToken: string }> {
  const { data } = await http.post<AuthResponse>('/auth/login', { email, password });
  if (!data.data.user) throw new Error('Authentication response did not include a user');
  return { user: data.data.user, accessToken: data.data.accessToken };
}

export async function register(input: { displayName: string; username: string; email: string; password: string }): Promise<{ user: AuthUser; accessToken: string }> {
  const { data } = await http.post<AuthResponse>('/auth/register', input);
  if (!data.data.user) throw new Error('Registration response did not include a user');
  return { user: data.data.user, accessToken: data.data.accessToken };
}

export async function refreshAccessToken(): Promise<string> {
  const { data } = await http.post<{ data: { accessToken: string } }>('/auth/refresh');
  return data.data.accessToken;
}

export async function logout(): Promise<void> {
  await http.post('/auth/logout');
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data } = await http.get<{ data: AuthUser }>('/auth/me');
  return data.data;
}

export async function requestPasswordReset(email: string): Promise<string> {
  const { data } = await http.post<{ message: string }>('/auth/forgot-password', { email });
  return data.message;
}

export async function resetPassword(token: string, password: string): Promise<string> {
  const { data } = await http.post<{ message: string }>('/auth/reset-password', { token, password });
  return data.message;
}
