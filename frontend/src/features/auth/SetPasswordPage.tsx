import { useState } from 'react';
import { api } from '../../api';
import { Button, ButtonLink, Empty, PageHead, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';

/** Opened from a one-time link. The code sits after the # sign of the address. */
export function SetPasswordPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [saved, setSaved] = useState(false);
  const { values, errors, busy, set, submit, form } = useForm({ password: '', again: '' },
    (v) => ({ password: v.password.length < 12 && 'Use at least 12 characters.', again: v.password.length >= 12 && v.again !== v.password && 'The two passwords are different.' }),
    async (v) => { await api.setPassword(token, v.password); setSaved(true); });

  if (!token || saved) {
    return (
      <main className="alone">
        <Empty wholePage title={saved ? 'You’re ready' : 'This link is not complete'}>
          <p>{saved ? 'Your password is saved. Sign in with your work email.' : 'Copy the whole link from your message, or ask an admin for a new one.'}</p>
          <ButtonLink tone="primary" to="/sign-in">Go to sign in</ButtonLink>
        </Empty>
      </main>
    );
  }
  return (
    <main className="alone">
      <PageHead title="Choose your password" lead="Use at least 12 characters. A few unrelated words work well." />
      <form ref={form} className={ui.form} onSubmit={submit} noValidate>
        {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
        <TextField label="New password" type="password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} />
        <TextField label="Repeat the password" type="password" autoComplete="new-password" value={values.again} onChange={set('again')} error={errors.again} />
        <Button tone="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
      </form>
    </main>
  );
}
