import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { api } from '../../api';
import type { User } from '../../api/types';

interface Auth {
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<Auth | null>(null);

// Only for the mock. The real app asks the server who is signed in, using an httpOnly cookie.
const STORAGE_KEY = 'solmare-sample-user';

const savedUser = (): User | null => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(savedUser);
  const auth = useMemo<Auth>(() => ({
    user,
    async signIn(email, password) {
      const signedIn = await api.signIn(email, password);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(signedIn));
      setUser(signedIn);
    },
    signOut() {
      sessionStorage.removeItem(STORAGE_KEY);
      setUser(null);
    },
  }), [user]);
  return <AuthContext value={auth}>{children}</AuthContext>;
}

/** For pages that only exist inside the signed-in area. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error('This page needs a signed-in user');
  return user;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthProvider');
  return auth;
}
