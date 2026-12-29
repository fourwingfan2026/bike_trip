import { createContext, type ReactNode, use, useState } from 'react';

import type { Session } from './api';

type Auth = {
  session: Session | null;
  signIn: (session: Session) => void;
  signOut: () => void;
};

const AuthContext = createContext<Auth | null>(null);

/** Holds the login in memory, so it is forgotten when the app closes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

  return (
    <AuthContext value={{ session, signIn: setSession, signOut: () => setSession(null) }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): Auth {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
