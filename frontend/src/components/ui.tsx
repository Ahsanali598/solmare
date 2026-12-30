import { ArrowLeft, X } from 'lucide-react';
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './ui.module.css';

export { styles as ui };

type Tone = 'plain' | 'primary' | 'danger' | 'quiet';
const buttonClass = (tone: Tone) => `${styles.button} ${tone === 'plain' ? '' : styles[tone]}`;

export function Button({ tone = 'plain', type = 'button', ...rest }: ComponentProps<'button'> & { tone?: Tone }) {
  return <button {...rest} type={type} className={buttonClass(tone)} />;
}
export function ButtonLink({ tone = 'plain', ...rest }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link {...rest} className={buttonClass(tone)} />;
}

export function PageHead({ title, lead, back, children }: { title: string; lead?: ReactNode; back?: { to: string; label: string }; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} · Solmare`; return () => { document.title = 'Solmare'; }; }, [title]);
  return (
    <div className={styles.head}>
      <div>
        {back && <Link className={styles.back} to={back.to}><ArrowLeft size={17} aria-hidden="true" /> {back.label}</Link>}
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}

interface FieldProps { label: string; error?: string; hint?: string; className?: string }
interface Wiring { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }

/** Connects a label, hint and error to one control, so screen readers announce all three. */
function Field({ label, error, hint, className, children }: FieldProps & { children: (wiring: Wiring) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`${styles.field} ${className ?? ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={error ? styles.error : styles.hint}>{note}</p>}
    </div>
  );
}
type Change = { onChange: (value: string) => void };
export function TextField({ label, error, hint, className, onChange, ...rest }: FieldProps & Change & Omit<ComponentProps<'input'>, 'onChange'>) {
  return <Field {...{ label, error, hint, className }}>{(wiring) => <input {...rest} {...wiring} onChange={(e) => onChange(e.target.value)} />}</Field>;
}
export function TextArea({ label, error, hint, className, onChange, ...rest }: FieldProps & Change & Omit<ComponentProps<'textarea'>, 'onChange'>) {
  return <Field {...{ label, error, hint, className }}>{(wiring) => <textarea {...rest} {...wiring} onChange={(e) => onChange(e.target.value)} />}</Field>;
}
export function SelectField({ label, error, hint, className, onChange, options, ...rest }:
  FieldProps & Change & { options: { value: string; label: string }[] } & Omit<ComponentProps<'select'>, 'onChange'>) {
  return (
    <Field {...{ label, error, hint, className }}>
      {(wiring) => (
        <select {...rest} {...wiring} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </Field>
  );
}
export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className={styles.check}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}

export function Badge({ tone, children }: { tone?: 'good' | 'active' | 'warm' | 'bad'; children: ReactNode }) {
  return <span className={styles.badge} data-tone={tone}>{children}</span>;
}

export interface Column<T> { label: string; cell: (row: T) => ReactNode; right?: boolean }
export function DataTable<T extends { id: string }>({ caption, columns, rows }: { caption: string; columns: Column<T>[]; rows: T[] }) {
  // The roles look redundant, but browsers drop table meaning when CSS turns the rows into cards.
  /* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
  return (
    <table className={styles.table} role="table">
      <caption className="visually-hidden">{caption}</caption>
      <thead role="rowgroup"><tr role="row">{columns.map((c) => <th key={c.label} scope="col" role="columnheader" data-align={c.right ? 'right' : undefined}>{c.label}</th>)}</tr></thead>
      <tbody role="rowgroup">
        {rows.map((row) => (
          <tr key={row.id} role="row">
            {columns.map((c) => <td key={c.label} role="cell" data-label={c.label} data-align={c.right ? 'right' : undefined}><div>{c.cell(row)}</div></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
  /* eslint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
}

export function Loading({ what }: { what: string }) {
  return <div className={styles.bones}><span className="visually-hidden" role="status">Loading {what}</span><i /><i /><i /><i /></div>;
}
/** Set wholePage when nothing else on the page has a main heading. */
export function LoadError({ what, onRetry, wholePage }: { what: string; onRetry: () => void; wholePage?: boolean }) {
  const Heading = wholePage ? 'h1' : 'h2';
  return (
    <div className={styles.state} role="alert">
      <Heading>We couldn’t load {what}</Heading>
      <p>Check your connection, then try again.</p>
      <Button tone="primary" onClick={onRetry}>Try again</Button>
    </div>
  );
}
export function Empty({ title, children, wholePage }: { title: string; children?: ReactNode; wholePage?: boolean }) {
  const Heading = wholePage ? 'h1' : 'h2';
  return <div className={styles.state}><Heading>{title}</Heading>{children}</div>;
}

export function Dialog({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={id} onClose={onClose}>
      {open && (
        <>
          <div className={styles.dialogHead}>
            <h2 id={id}>{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close"><X size={22} strokeWidth={1.5} /></button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
