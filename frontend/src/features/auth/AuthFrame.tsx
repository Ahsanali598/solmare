import type { ReactNode } from 'react';
import { Photo } from '../../components/Photo';
import styles from './SignInPage.module.css';

/** The photo and panel around signing in and creating an account. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <div className={styles.photo}>
        <Photo name="terracotta-patio" sizes="(min-width: 900px) 60vw, 100vw" priority
          alt="A villa terrace with terracotta tiles, a potted agave and a pool" />
        <span className={styles.wordmark}>Solmare</span>
      </div>
      <main className={styles.panel}>{children}</main>
    </div>
  );
}
