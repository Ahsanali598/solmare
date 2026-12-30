import { lazy, Suspense } from 'react';
import type { Villa } from '../../api/types';
import styles from './villas.module.css';

const VillaMap = lazy(() => import('./VillaMap'));
const token = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

/** Shows the map, or a plain explanation when no Mapbox token is set. */
export function MapView({ villas, large }: { villas: Villa[]; large?: boolean }) {
  if (!token) {
    return <div className={styles.mapNote}><strong>The map is not connected yet</strong><span>It appears here once a Mapbox token is added.</span></div>;
  }
  return <Suspense fallback={<div className={`${styles.map} ${large ? styles.mapLarge : ''}`} />}><VillaMap villas={villas} token={token} large={large} /></Suspense>;
}
