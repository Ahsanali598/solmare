import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { api } from '../../api';
import { LoadError, Loading, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { useAuth } from './AuthContext';
import { AuthFrame } from './AuthFrame';
import { PasswordField } from './PasswordField';
import styles from './SignInPage.module.css';

interface Details { name: string; email: string; password: string }
const RESEND_AFTER = 30;

/** Name, email and password, then the code from the email, then straight into the app. */
export function SignUpPage() {
  const { user } = useAuth();
  const available = useLoad(useCallback(() => api.canSignUp(), []));
  // Kept only in memory. The server gets the password together with the code, never before it.
  const [details, setDetails] = useState<Details>({ name: '', email: '', password: '' });
  const [step, setStep] = useState<'details' | 'code' | 'waiting'>('details');

  if (user) return <Navigate to="/" replace />;
  return (
    <AuthFrame>
      <div className={styles.form}>
        {available.failed ? <LoadError what="this page" onRetry={available.reload} />
          : available.data === null ? <><h1 className="visually-hidden">Create your account</h1><Loading what="Create your account" /></>
          : !available.data ? <Message title="Ask for an account">New accounts can’t be made here yet. Ask an admin for one. They will send you a link to choose your password.</Message>
          : step === 'waiting' ? <Message title="Almost there">Your email is confirmed. An admin now needs to approve your account. After that, sign in with your email and password.</Message>
          : step === 'code' ? <CodeStep details={details} onBack={() => setStep('details')} onWaiting={() => setStep('waiting')} />
          : <DetailsStep initial={details} onSent={(sent) => { setDetails(sent); setStep('code'); }} />}
        {step !== 'code' && <p className={styles.switch}>Already have an account? <Link to="/sign-in">Sign in</Link></p>}
      </div>
    </AuthFrame>
  );
}

function Message({ title, children }: { title: string; children: string }) {
  return <div role="status"><h1>{title}</h1><p className={styles.lead}>{children}</p></div>;
}

function DetailsStep({ initial, onSent }: { initial: Details; onSent: (details: Details) => void }) {
  const { values, errors, busy, set, submit, form } = useForm(initial,
    (v) => ({
      name: !v.name.trim() && 'Enter your full name.',
      email: !/^\S+@\S+\.\S+$/.test(v.email.trim()) && 'Enter an email address, such as name@example.com.',
      password: (v.password.length < 12 && 'Use at least 12 characters.') || (new TextEncoder().encode(v.password).length > 72 && 'Use a shorter password, up to 72 characters.'),
    }),
    async (v) => {
      const details = { ...v, name: v.name.trim(), email: v.email.trim() };
      await api.sendSignUpCode(details.email);
      onSent(details);
    });
  return (
    <form ref={form} className={styles.step} onSubmit={submit} noValidate>
      <div>
        <h1>Create your account</h1>
        <p className={styles.lead}>We’ll email you a code to confirm your address.</p>
      </div>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Full name" autoComplete="name" maxLength={100} value={values.name} onChange={set('name')} error={errors.name} />
      <TextField label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
      <PasswordField autoComplete="new-password" hint="At least 12 characters" value={values.password} onChange={set('password')} error={errors.password} />
      <button type="submit" className={styles.submit} disabled={busy}>{busy ? 'Sending your code…' : 'Create account'}</button>
    </form>
  );
}

function CodeStep({ details, onBack, onWaiting }: { details: Details; onBack: () => void; onWaiting: () => void }) {
  const { signUp } = useAuth();
  const [wait, setWait] = useState(RESEND_AFTER);
  const [resent, setResent] = useState<{ text: string; failed?: boolean } | null>(null);
  const { values, errors, busy, set, submit, form } = useForm({ code: '' },
    (v) => ({ code: !/^\d{6}$/.test(v.code) && 'Enter the six numbers from the email.' }),
    async (v) => { if (!await signUp({ ...details, code: v.code })) onWaiting(); });

  // The button that had the focus is gone, so move on to the code.
  useEffect(() => form.current?.querySelector('input')?.focus(), [form]);
  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function resend() {
    setWait(RESEND_AFTER);
    setResent(null);
    try {
      await api.sendSignUpCode(details.email);
      setResent({ text: 'We sent a new code. Older codes no longer work.' });
    } catch (error) {
      setResent({ text: (error as Error).message, failed: true });
    }
  }

  return (
    <form ref={form} className={styles.step} onSubmit={submit} noValidate>
      <div>
        <h1>Check your email</h1>
        <p className={styles.lead}>Enter the six-number code we sent to <strong>{details.email}</strong>. It works for 15 minutes.</p>
      </div>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Code" className={styles.code} inputMode="numeric" autoComplete="one-time-code" value={values.code}
        onChange={(code) => set('code')(code.replace(/\D/g, '').slice(0, 6))} error={errors.code} />
      <button type="submit" className={styles.submit} disabled={busy}>{busy ? 'Checking…' : 'Confirm and continue'}</button>
      {resent && <p className={resent.failed ? styles.formError : styles.lead} role="status">{resent.text}</p>}
      <div className={styles.switch}>
        <p>Nothing there? Look in your spam folder. If this email already has an account, the message says so instead.</p>
        <p className={styles.choices}>
          <button type="button" onClick={resend} disabled={wait > 0}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
          <button type="button" onClick={onBack}>Change my details</button>
        </p>
      </div>
    </form>
  );
}
