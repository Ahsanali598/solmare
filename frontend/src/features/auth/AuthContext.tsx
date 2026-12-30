import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../../api';
import { onSignedOut } from '../../api/restApi';
import type { SignUpInput, User } from '../../api/types';
import { LoadError, Loading } from '../../components/ui';

interface Auth {
  user: User | null;
  /** True when the server ended the session, rather than the person. */
  ended: boolean;
  /** True after someone signs out on purpose, so the next person starts on the dashboard. */
  left: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  /** False when an admin must approve the account before the person can enter. */
  signUp: (input: SignUpInput) => Promise<boolean>;
  signOut: () => void;
}

const AuthContext = createContext<Auth | null>(null);

/** Asks the server who is signed in. The session itself is in a cookie that scripts cannot read. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; ended?: boolean; left?: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);

  const check = useCallback(() => {
    setFailed(false);
    api.getSession().then((user) => setState({ user }), () => setFailed(true));
  }, []);
  useEffect(() => {
    onSignedOut(() => setState((old) => (old?.user ? { user: null, ended: true } : old)));
    // A free server sleeps when nobody uses it and needs up to a minute to wake.
    const timer = window.setTimeout(() => setSlow(true), 4000);
    check();
    return () => window.clearTimeout(timer);
  }, [check]);

  const user = state?.user ?? null;
  const ended = state?.ended ?? false;
  const left = state?.left ?? false;
  const auth = useMemo<Auth>(() => ({
    user,
    ended,
    left,
    async signIn(email, password) { setState({ user: await api.signIn(email, password) }); },
    async signUp(input) {
      const created = await api.confirmSignUp(input);
      if (created) setState({ user: created });
      return created !== null;
    },
    signOut() {
      // Leave at once. If the server cannot be told, its session still ends by itself.
      setState({ user: null, left: true });
      api.signOut().catch(() => {});
    },
  }), [user, ended, left]);

  if (failed) return <main className="alone"><LoadError what="Solmare" onRetry={check} wholePage /></main>;
  if (!state) return <main className="alone"><h1 className="visually-hidden">Solmare</h1><Loading what="Solmare" />{slow && <p role="status">The server is waking up. This can take a minute.</p>}</main>;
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
