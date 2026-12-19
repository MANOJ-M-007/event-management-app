import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoginInput, PublicUser, SignupInput } from '@event-app/shared';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { queryKeys } from '../hooks/query-keys';
import { AuthContext, type AuthContextValue } from './auth-context';

/**
 * Knows who is signed in. The login token itself lives in an httpOnly cookie that JavaScript
 * cannot read, so the app asks the API (/auth/me) instead.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();

  const { data: user } = useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return (await authApi.me()).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
  });

  // When the signed-in user changes, drop all OTHER cached data (another user may see different
  // things, e.g. "You're registered") and update the "me" entry in place. Using client.clear()
  // here was a bug: it also removed the "me" query this component watches, so the header kept
  // showing the previous user after logout.
  const switchUser = (next: PublicUser | null) => {
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== queryKeys.me[0] });
    client.setQueryData(queryKeys.me, next);
  };

  const value: AuthContextValue = {
    user,
    login: async (input: LoginInput) => {
      const { user } = await authApi.login(input);
      switchUser(user);
      return user;
    },
    signup: async (input: SignupInput) => {
      const { user } = await authApi.signup(input);
      switchUser(user);
      return user;
    },
    logout: async () => {
      await authApi.logout();
      switchUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
