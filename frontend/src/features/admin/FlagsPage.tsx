import { useState } from 'react';
import { api } from '../../api';
import type { Flag } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Loading, PageHead, ui } from '../../components/ui';
import { useFlags } from './FlagsContext';
import styles from './FlagsPage.module.css';

export function FlagsPage() {
  const { list, update } = useFlags();
  const { say, fail } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function toggle(flag: Flag) {
    setBusy(flag.key);
    try {
      update(await api.setFlag(flag.key, !flag.on));
      say(`${flag.name} turned ${flag.on ? 'off' : 'on'}`);
    } catch (error) { fail(error); } finally { setBusy(null); }
  }
  return (
    <>
      <PageHead title="Feature flags" lead="Turn a feature off and it disappears for everyone. Its data is kept." />
      {!list ? <Loading what="feature flags" /> : (
        <ul className={`${ui.panel} ${ui.lines} ${styles.list}`}>
          {list.map((flag) => (
            <li key={flag.key}>
              <div id={`flag-${flag.key}`}>{flag.name}<small>{flag.description}</small></div>
              <button type="button" role="switch" aria-checked={flag.on} aria-labelledby={`flag-${flag.key}`} disabled={busy === flag.key} className={styles.switch} onClick={() => toggle(flag)}>
                <span aria-hidden="true">{flag.on ? 'On' : 'Off'}</span><i aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
