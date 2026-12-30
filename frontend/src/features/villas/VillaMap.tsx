import 'mapbox-gl/dist/mapbox-gl.css';
import mapboxgl from 'mapbox-gl';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Villa } from '../../api/types';
import styles from './villas.module.css';

/** The Mapbox drawing itself. Loaded only when a map is shown, because the library is large. */
export default function VillaMap({ villas, token, large }: { villas: Villa[]; token: string; large?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!holder.current || !villas.length) return;
    if (!mapboxgl.supported()) { setFailed(true); return; }
    const map = new mapboxgl.Map({
      container: holder.current, accessToken: token, style: 'mapbox://styles/mapbox/light-v11',
      center: [villas[0].longitude, villas[0].latitude], zoom: 11, cooperativeGestures: true,
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }));
    map.on('error', () => setFailed(true));
    for (const villa of villas) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = styles.pin;
      pin.setAttribute('aria-label', villa.name);
      pin.title = villa.name;
      if (large) pin.addEventListener('click', () => navigate(`/villas/${villa.id}`));
      new mapboxgl.Marker({ element: pin, anchor: 'bottom' }).setLngLat([villa.longitude, villa.latitude]).addTo(map);
    }
    if (villas.length > 1) {
      const bounds = new mapboxgl.LngLatBounds();
      villas.forEach((v) => bounds.extend([v.longitude, v.latitude]));
      map.fitBounds(bounds, { padding: 70, animate: false });
    }
    return () => map.remove();
  }, [villas, token, large, navigate]);

  if (failed) return <p className={styles.mapNote}>The map can’t be shown right now. The addresses are still correct.</p>;
  return <div ref={holder} className={`${styles.map} ${large ? styles.mapLarge : ''}`} />;
}
