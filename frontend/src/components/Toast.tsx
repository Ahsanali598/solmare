import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { RuleError } from '../api/errors';
import { ui } from './ui';

interface Notify { (message: string): void }
const ToastContext = createContext<{ say: Notify; fail: (error: unknown) => void }>({ say: () => {}, fail: () => {} });

/** Short confirmations at the bottom of the screen, also read aloud by screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; bad: boolean } | null>(null);
  const timer = useRef<number>(undefined);
  const show = useCallback((message: string, bad: boolean) => {
    window.clearTimeout(timer.current);
    setToast({ message, bad });
    timer.current = window.setTimeout(() => setToast(null), bad ? 7000 : 4000);
  }, []);
  const say = useCallback((message: string) => show(message, false), [show]);
  const fail = useCallback((error: unknown) =>
    show(error instanceof RuleError ? error.message : 'That didn’t work. Check your connection and try again.', true), [show]);
  return (
    <ToastContext value={{ say, fail }}>
      {children}
      <div role="status">{toast && <div className={ui.toast} data-tone={toast.bad ? 'bad' : undefined}>{toast.message}</div>}</div>
    </ToastContext>
  );
}
export const useToast = () => useContext(ToastContext);
