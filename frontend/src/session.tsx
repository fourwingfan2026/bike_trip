import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import * as api from '@/api';
import { updateReminders } from '@/reminders';

const TOKEN_KEY = 'session-token';

type SessionState =
  | { status: 'loading' }
  | { status: 'offline'; message: string }
  | { status: 'loggedOut' }
  | { status: 'loggedIn'; token: string; user: api.User };

type SessionContextValue = {
  session: SessionState;
  /** Check the saved login again, after `offline`. */
  retry: () => void;
  logIn: (email: string, password: string) => Promise<void>;
  signUp: (details: api.SignupDetails) => Promise<void>;
  logOut: () => Promise<void>;
  /** Make a request as the logged-in user. Logs out if the login has expired. */
  withToken: <T>(send: (token: string) => Promise<T>) => Promise<T>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

async function restoreSession(): Promise<SessionState> {
  // An unreadable token is as good as none: the user can log in again.
  const token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
  if (!token) return { status: 'loggedOut' };

  try {
    return { status: 'loggedIn', token, user: await api.getMe(token) };
  } catch (error) {
    if (error instanceof api.ApiError && error.status === 401) {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      return { status: 'loggedOut' };
    }
    // Keep the token, so a bad connection doesn't log the user out.
    return { status: 'offline', message: (error as Error).message };
  }
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    restoreSession().then(setSession);
  }, []);

  useEffect(() => {
    // However the user was logged out, this phone should stop reminding them.
    if (session.status === 'loggedOut') updateReminders([]);
  }, [session.status]);

  const retry = useCallback(() => {
    setSession({ status: 'loading' });
    restoreSession().then(setSession);
  }, []);

  const logIn = useCallback(async (email: string, password: string) => {
    const { access_token: token, user } = await api.login(email, password);
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    setSession({ status: 'loggedIn', token, user });
  }, []);

  const signUp = useCallback(
    async (details: api.SignupDetails) => {
      await api.signup(details);
      try {
        await logIn(details.email, details.password);
      } catch {
        throw new Error('Your account is ready, but we could not log you in. Please log in.');
      }
    },
    [logIn],
  );

  const logOut = useCallback(async () => {
    if (session.status !== 'loggedIn') return;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setSession({ status: 'loggedOut' });
    // Without a connection the backend's copy stays until it expires.
    api.logout(session.token).catch(() => {});
  }, [session]);

  const token = session.status === 'loggedIn' ? session.token : null;
  const withToken = useCallback(
    async <T,>(send: (token: string) => Promise<T>) => {
      if (!token) throw new Error('Please log in again.');
      try {
        return await send(token);
      } catch (error) {
        if (error instanceof api.ApiError && error.status === 401) {
          await SecureStore.deleteItemAsync(TOKEN_KEY);
          setSession({ status: 'loggedOut' });
        }
        throw error;
      }
    },
    [token],
  );

  const value = useMemo(
    () => ({ session, retry, logIn, signUp, logOut, withToken }),
    [session, retry, logIn, signUp, logOut, withToken],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}
