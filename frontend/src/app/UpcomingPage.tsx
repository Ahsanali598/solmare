import { Link, useLocation } from 'react-router';
import { labelFor } from './navigation';

/** Stands in for pages that are built after the design is approved. */
export function UpcomingPage() {
  const label = labelFor(useLocation().pathname);
  return (
    <div style={{ maxWidth: '34rem', display: 'grid', gap: '1rem' }}>
      <h1 style={{ fontSize: 'clamp(2.4rem, 6vw, 3.6rem)' }}>{label ?? 'Page not found'}</h1>
      <p>{label ? 'This page is built once the design sample is approved.' : 'Check the address, or go back to the dashboard.'}</p>
      <p><Link to="/">Back to dashboard</Link></p>
    </div>
  );
}
