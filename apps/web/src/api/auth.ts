import type { LoginInput, PublicUser, SignupInput } from '@event-app/shared';
import { api } from './client';

export const authApi = {
  me: () => api<{ user: PublicUser }>('/auth/me'),
  login: (input: LoginInput) =>
    api<{ user: PublicUser }>('/auth/login', { method: 'POST', body: input }),
  signup: (input: SignupInput) =>
    api<{ user: PublicUser }>('/auth/signup', { method: 'POST', body: input }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
};
