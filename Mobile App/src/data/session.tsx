import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, setSessionEndedHandler, setToken } from './api';
import { clearPrivateFiles } from './files';
import { clearSavedQueries } from './query-client';
import { cancelReminders } from './reminders';
import type { Session, User } from './types';
import { THEME_KEY } from '@/ui/theme';

const TOKEN_KEY = 'drderma_token';
const USER_KEY = 'session.user';

interface SessionValue {
  status: 'loading' | 'signed-out' | 'signed-in';
  user: User | null;
  /** True when the server ended the session, so the sign-in screen can explain why. */
  expired: boolean;
  signIn: (session: Session) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Removes everything on this phone that belongs to the signed-in person. */
async function clearPersonalData(): Promise<void> {
  await Promise.allSettled([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    clearSavedQueries(),
    cancelReminders(),
    // Everything except the light or dark choice, which belongs to the phone and not to the person
    AsyncStorage.getAllKeys().then((keys) => AsyncStorage.multiRemove(keys.filter((key) => key !== THEME_KEY))),
    clearPrivateFiles(),
    Image.clearDiskCache(),
    Image.clearMemoryCache(),
  ]);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Pick<SessionValue, 'status' | 'user' | 'expired'>>({
    status: 'loading',
    user: null,
    expired: false,
  });

  const setUser = useCallback((user: User) => {
    setState((s) => (s.status === 'signed-in' ? { ...s, user } : s));
    void AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  }, []);

  // Signing in again right away must not race the clean-up of the account before
  const clearing = useRef<Promise<void>>(Promise.resolve());

  const end = useCallback(async (expired: boolean) => {
    setToken(null);
    setState({ status: 'signed-out', user: null, expired });
    clearing.current = clearPersonalData();
    await clearing.current;
  }, []);

  useEffect(() => {
    setSessionEndedHandler(() => void end(true));
    void (async () => {
      try {
        const [token, saved] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), AsyncStorage.getItem(USER_KEY)]);
        if (token && saved) {
          setToken(token);
          setState({ status: 'signed-in', user: JSON.parse(saved) as User, expired: false });
          // Refresh quietly. If this fails because there is no internet, the saved login stays.
          api.me().then(setUser, () => {});
          return;
        }
      } catch {
        // Saved login could not be read, for example after restoring a phone. Ask to sign in again.
      }
      setState({ status: 'signed-out', user: null, expired: false });
      void api.wake();
    })();
  }, [end, setUser]);

  const signIn = useCallback(async ({ access_token, user }: Session) => {
    await clearing.current;
    setToken(access_token);
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, access_token),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(user)),
    ]);
    setState({ status: 'signed-in', user, expired: false });
  }, []);

  const signOut = useCallback(() => end(false), [end]);

  const value = useMemo(() => ({ ...state, signIn, signOut, setUser }), [state, signIn, signOut, setUser]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession needs SessionProvider');
  return value;
}

/** For screens that only exist while signed in. */
export function useUser(): User {
  const { user } = useSession();
  return user ?? GUEST;
}

// Shown for a single frame while a signed-in screen closes during sign-out
const GUEST: User = {
  id: 0,
  username: '',
  email: '',
  patient_id: '',
  age: null,
  skin_type: null,
  hair_type: null,
  gender: null,
  is_admin: false,
  created_at: new Date(0).toISOString(),
};
