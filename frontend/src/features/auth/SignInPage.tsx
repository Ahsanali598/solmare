import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { sampleMode } from '../../api';
import type { Role } from '../../api/types';
import { roleNames } from '../../app/navigation';
import { useAuth } from './AuthContext';
import { AuthFrame } from './AuthFrame';
import styles from './SignInPage.module.css';

// Only the addresses. The password is never in the page, because the site is public.
const sampleAccounts: [Role, string][] = [['ADMIN', 'admin@solmare.example'], ['OPERATIONS', 'operations@solmare.example'], ['CONCIERGE', 'concierge@solmare.example']];

interface Errors { email?: string; password?: string; form?: string }

const validate = (email: string, password: string): Errors => ({
  ...(!/^\S+@\S+\.\S+$/.test(email.trim()) && { email: 'Enter your work email, such as name@solmare.example.' }),
  ...(!password && { password: 'Enter your password.' }),
});

export function SignInPage() {
  const { user, signIn, ended } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  if (user) return <Navigate to={from} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate(email, password);
    setErrors(found);
    if (found.email) return emailInput.current?.focus();
    if (found.password) return passwordInput.current?.focus();
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (error) {
      setErrors({ form: (error as Error).message });
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
        <form className={styles.form} onSubmit={submit} noValidate>
          <div>
            <h1>Welcome back</h1>
            <p className={styles.lead}>Sign in to look after today’s guests.</p>
          </div>

          {ended && !errors.form && <p className={styles.formError} role="status">You were signed out. Sign in again to carry on.</p>}
          {errors.form && <p className={styles.formError} role="alert">{errors.form}</p>}

          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input id="email" ref={emailInput} type="email" autoComplete="username" value={email}
              onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined} />
            {errors.email && <p id="email-error" className={styles.error}>{errors.email}</p>}
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <div className={styles.password}>
              <input id="password" ref={passwordInput} type={visible ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined} />
              <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>
                {visible ? <EyeOff size={20} strokeWidth={1.5} /> : <Eye size={20} strokeWidth={1.5} />}
              </button>
            </div>
            {errors.password && <p id="password-error" className={styles.error}>{errors.password}</p>}
          </div>

          <button type="submit" className={styles.submit} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>

          <p className={styles.switch}>New to Solmare? <Link to="/sign-up">Create an account</Link></p>

          <fieldset className={styles.samples}>
            <legend>{sampleMode ? 'Sample accounts: choose a role' : 'Sample accounts: choose a role, then type the password'}</legend>
            {sampleAccounts.map(([role, address]) => (
              <button key={role} type="button" onClick={() => {
                setEmail(address);
                setPassword(sampleMode ? 'sample-only' : '');
                setErrors({});
                if (!sampleMode) passwordInput.current?.focus();
              }}>
                {roleNames[role]}
              </button>
            ))}
          </fieldset>
        </form>
    </AuthFrame>
  );
}
