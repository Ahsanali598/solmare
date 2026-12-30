import { useCallback, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { api } from '../../api';
import { LoadError, Loading, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { useAuth } from './AuthContext';
import { AuthFrame } from './AuthFrame';
import styles from './SignInPage.module.css';

/** Email first, then the code with a name and password, then an admin approves. */
export function SignUpPage() {
  const { user } = useAuth();
  const available = useLoad(useCallback(() => api.canSignUp(), []));
  const [email, setEmail] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (user) return <Navigate to="/" replace />;
  return (
    <AuthFrame>
      <div className={styles.form}>
        {available.failed ? <LoadError what="this page" onRetry={available.reload} />
          : available.data === null ? <><h1 className="visually-hidden">Create an account</h1><Loading what="Create an account" /></>
          : !available.data ? <Message title="Ask for an account">New accounts can’t be made here yet. Ask an admin for one. They will send you a link to choose your password.</Message>
          : done ? <Message title="Almost there">Your email is confirmed. An admin now needs to approve your account. After that, sign in with your email and password.</Message>
          : email ? <DetailsStep email={email} onBack={() => setEmail(null)} onDone={() => setDone(true)} />
          : <EmailStep onSent={setEmail} />}
        <p className={styles.switch}>Already have an account? <Link to="/sign-in">Sign in</Link></p>
      </div>
    </AuthFrame>
  );
}

function Message({ title, children }: { title: string; children: string }) {
  return <div role="status"><h1>{title}</h1><p className={styles.lead}>{children}</p></div>;
}

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ email: '' },
    (v) => ({ email: !/^\S+@\S+\.\S+$/.test(v.email.trim()) && 'Enter an email address, such as name@example.com.' }),
    async (v) => { await api.sendSignUpCode(v.email.trim()); onSent(v.email.trim()); });
  return (
    <form ref={form} className={styles.step} onSubmit={submit} noValidate>
      <div>
        <h1>Create an account</h1>
        <p className={styles.lead}>We’ll email you a code to check that the address is yours.</p>
      </div>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
      <button type="submit" className={styles.submit} disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
    </form>
  );
}

function DetailsStep({ email, onBack, onDone }: { email: string; onBack: () => void; onDone: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ code: '', name: '', password: '' },
    (v) => ({
      code: !/^\d{6}$/.test(v.code.trim()) && 'Enter the six numbers from the email.',
      name: !v.name.trim() && 'Enter your full name.',
      password: v.password.length < 12 && 'Use at least 12 characters.',
    }),
    async (v) => { await api.confirmSignUp({ email, code: v.code.trim(), name: v.name.trim(), password: v.password }); onDone(); });
  return (
    <form ref={form} className={styles.step} onSubmit={submit} noValidate>
      <div>
        <h1>Check your email</h1>
        <p className={styles.lead}>We sent a message to <strong>{email}</strong>. The code works for 15 minutes. If you can’t find it, look in your spam folder.</p>
      </div>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Six-number code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={values.code} onChange={set('code')} error={errors.code} />
      <TextField label="Full name" autoComplete="name" maxLength={100} value={values.name} onChange={set('name')} error={errors.name} />
      <TextField label="Password, at least 12 characters" type="password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} />
      <button type="submit" className={styles.submit} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p className={styles.switch}><button type="button" onClick={onBack}>Use another email or send a new code</button></p>
    </form>
  );
}
