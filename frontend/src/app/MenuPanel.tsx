import { ChevronDown, LogOut, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import type { User } from '../api/types';
import { useFlags } from '../features/admin/FlagsContext';
import styles from './MenuPanel.module.css';
import { roleNames, sectionsFor } from './navigation';

interface Props {
  open: boolean;
  onClose: () => void;
  user: User;
  onSignOut: () => void;
}

/** A native modal dialog, so the browser handles Escape, focus and the page behind it. */
export function MenuPanel({ open, onClose, user, onSignOut }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  const { isOn } = useFlags();
  const sections = sectionsFor(user.role, isOn);
  const current = sections.find((s) => s.items.some((item) => item.to === pathname))?.label ?? 'Today';
  const [expanded, setExpanded] = useState<string | null>(current);

  useEffect(() => {
    if (open) {
      setExpanded(current);
      dialog.current?.showModal();
    } else if (dialog.current?.open) {
      dialog.current.close();
    }
  }, [open, current]);

  return (
    // A click on the dialog itself, not its content, is a click on the backdrop. Escape is the keyboard equivalent.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog ref={dialog} className={styles.panel} aria-label="Menu" onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <span className={styles.wordmark}>Solmare</span>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close menu"><X size={24} strokeWidth={1.5} /></button>
        </div>
        <nav aria-label="All features">
          <ul>
            {sections.map((section) => {
              const isOpen = expanded === section.label;
              const id = `menu-${section.label.toLowerCase()}`;
              return (
                <li key={section.label} className={styles.section}>
                  <button type="button" className={styles.heading} aria-expanded={isOpen} aria-controls={id}
                    onClick={() => setExpanded(isOpen ? null : section.label)}>
                    {section.label}
                    <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                  <div id={id} className={styles.drawer} data-open={isOpen} inert={!isOpen}>
                    <ul>
                      {section.items.map(({ label, to, icon: Icon }) => (
                        <li key={to}>
                          <NavLink to={to} end onClick={onClose} className={styles.item}>
                            <Icon size={19} strokeWidth={1.5} aria-hidden="true" /> {label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={styles.person}>
          <div><strong>{user.name}</strong><span>{roleNames[user.role]}</span></div>
          <button type="button" onClick={onSignOut}><LogOut size={18} strokeWidth={1.5} aria-hidden="true" /> Sign out</button>
        </div>
      </div>
    </dialog>
  );
}
