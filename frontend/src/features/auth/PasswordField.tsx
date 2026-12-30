import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type Ref } from 'react';
import styles from './SignInPage.module.css';

interface Props { label?: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; autoComplete: string; ref?: Ref<HTMLInputElement> }

/** A password with a button to show it. */
export function PasswordField({ label = 'Password', value, onChange, error, hint, autoComplete, ref }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const note = error ?? hint;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input id={id} ref={ref} type={visible ? 'text' : 'password'} autoComplete={autoComplete} value={value}
          onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={note ? `${id}-note` : undefined} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>
          {visible ? <EyeOff size={20} strokeWidth={1.5} /> : <Eye size={20} strokeWidth={1.5} />}
        </button>
      </div>
      {note && <p id={`${id}-note`} className={error ? styles.error : styles.hint}>{note}</p>}
    </div>
  );
}
