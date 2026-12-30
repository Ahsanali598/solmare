import { LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import type { User } from '../api/types';
import { useAuth } from '../features/auth/AuthContext';
import styles from './AppShell.module.css';
import { MenuPanel } from './MenuPanel';
import { canCreateTrips, quickLinks, roleNames } from './navigation';

const initials = (name: string) => name.split(' ').map((part) => part[0]).join('').slice(0, 2);

export function AppShell({ user }: { user: User }) {
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const topMarker = useRef<HTMLDivElement>(null);
  const overPhoto = pathname === '/' && !scrolled;

  // The header is clear over the dashboard photo and turns solid once the page moves.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    if (topMarker.current) observer.observe(topMarker.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => window.scrollTo(0, 0), [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <div ref={topMarker} className={styles.topMarker} />
      <header className={`${styles.header} ${overPhoto ? styles.clear : ''}`}>
        <div className={styles.left}>
          <button type="button" className={styles.menuButton} onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog" aria-expanded={menuOpen}>
            <span className={styles.lines} aria-hidden="true"><i /><i /><i /></span>
            <span className={styles.menuWord}>Menu</span>
          </button>
          <nav className={styles.quick} aria-label="Quick links">
            {quickLinks.map((link) => <NavLink key={link.to} to={link.to} end>{link.label}</NavLink>)}
          </nav>
        </div>
        <Link to="/" className={styles.wordmark} aria-label="Solmare, go to dashboard">Solmare</Link>
        <div className={styles.right}>
          {canCreateTrips(user.role) && <Link to="/trips/new" className={styles.newTrip}>New trip</Link>}
          <button type="button" className={styles.avatar} popoverTarget="account" aria-label="Your account">
            {initials(user.name)}
          </button>
          <div id="account" popover="auto" className={styles.account}>
            <strong>{user.name}</strong>
            <span>{roleNames[user.role]}</span>
            <button type="button" onClick={signOut}><LogOut size={17} aria-hidden="true" /> Sign out</button>
          </div>
        </div>
      </header>
      <MenuPanel open={menuOpen} onClose={() => setMenuOpen(false)} user={user} onSignOut={signOut} />
      <main id="main" tabIndex={-1} className={pathname === '/' ? undefined : styles.page}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <span>Solmare back office</span>
        <Link to="/credits">Photo credits</Link>
      </footer>
    </>
  );
}
