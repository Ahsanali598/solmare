import { useRef, useState, type FormEvent } from 'react';
import { RuleError } from '../api/errors';

type Errors<T> = Partial<Record<keyof T | 'form', string>>;

/** Holds the values and errors of a form. Errors from the server appear beside the field they belong to. */
export function useForm<T extends object>(initial: T, validate: (values: T) => Partial<Record<keyof T, string | false>>, save: (values: T) => Promise<void>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors<T>>({});
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const set = <K extends keyof T>(key: K) => (value: T[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }));
  };

  const show = (found: Errors<T>) => {
    setErrors(found);
    // After the errors are drawn, take the person to the first one.
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus());
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = Object.fromEntries(Object.entries(validate(values)).filter(([, message]) => message)) as Errors<T>;
    if (Object.keys(found).length) return show(found);
    setErrors({});
    setBusy(true);
    try {
      await save(values);
    } catch (error) {
      const message = error instanceof RuleError ? error.message : 'Your changes weren’t saved. Check your connection and try again.';
      const field = error instanceof RuleError && error.field && error.field in values ? error.field : 'form';
      show({ [field]: message } as Errors<T>);
    } finally {
      setBusy(false);
    }
  }

  return { values, errors, busy, set, submit, form };
}
