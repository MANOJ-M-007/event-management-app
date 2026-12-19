import { createContext, useContext } from 'react';
import type { LoginInput, PublicUser, SignupInput } from '@event-app/shared';

export interface AuthContextValue {
  /** undefined while the first "who am I?" request is loading; null when signed out. */
  user: PublicUser | null | undefined;
  login: (input: LoginInput) => Promise<PublicUser>;
  signup: (input: SignupInput) => Promise<PublicUser>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
