import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { sampleMode } from '../../api';
import { roleNames } from '../../app/navigation';
import { Photo } from '../../components/Photo';
import { useAuth } from './AuthContext';
import styles from './SignInPage.module.css';

const sampleUsers = import.meta.env.MODE === 'sample' || import.meta.env.MODE === 'test' ? (await import('../../mocks/data')).sampleUsers : [];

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
    <div className={styles.page}>
      <div className={styles.photo}>
        <Photo name="terracotta-patio" sizes="(min-width: 900px) 60vw, 100vw" priority
          alt="A villa terrace with terracotta tiles, a potted agave and a pool" />
        <span className={styles.wordmark}>Solmare</span>
      </div>
      <main className={styles.panel}>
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

          {sampleMode && <fieldset className={styles.samples}>
            <legend>Design sample: fill in a role</legend>
            {sampleUsers.map((sample) => (
              <button key={sample.role} type="button"
                onClick={() => { setEmail(sample.email); setPassword('sample-only'); setErrors({}); }}>
                {roleNames[sample.role]}
              </button>
            ))}
          </fieldset>}
        </form>
      </main>
    </div>
  );
}
