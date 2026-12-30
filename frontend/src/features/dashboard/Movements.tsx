import { Link } from 'react-router';
import type { Movement } from '../../api/types';
import { Photo } from '../../components/Photo';
import { useTilt } from '../../components/useTilt';
import styles from './Movements.module.css';
import { count } from './summary';

export function Movements({ arrivals, departures }: { arrivals: Movement[]; departures: Movement[] }) {
  return (
    <section aria-labelledby="arrivals-title">
      <h2 id="arrivals-title">Arriving today</h2>
      {arrivals.length ? (
        <ul className={styles.cards}>
          {arrivals.map((arrival) => <ArrivalCard key={arrival.tripRef} arrival={arrival} />)}
        </ul>
      ) : <p className={styles.empty}>No one arrives today. New trips appear here on their first day.</p>}

      <h3 className={styles.departTitle}>Departing today</h3>
      {departures.length ? (
        <ul className={styles.rows}>
          {departures.map((d) => (
            <li key={d.tripRef}>
              <time>{d.time}</time>
              <div><Link to={`/trips/${d.tripId}`}>{d.guest}</Link><span>{d.villa.name}, {d.villa.place}</span></div>
              <span className={styles.transfer}>{d.transfer ?? 'No transfer booked'}</span>
              <span className={styles.ref}>{d.tripRef}</span>
            </li>
          ))}
        </ul>
      ) : <p className={styles.empty}>No one leaves today.</p>}
    </section>
  );
}

function ArrivalCard({ arrival }: { arrival: Movement }) {
  const tilt = useTilt<HTMLLIElement>();
  return (
    <li className={styles.card} {...tilt}>
      <div className={styles.frame}>
        <Photo name={arrival.villa.photo} alt="" sizes="(min-width: 900px) 32vw, 100vw" />
      </div>
      <div className={styles.cardText}>
        <div className={styles.cardTop}><h3><Link to={`/trips/${arrival.tripId}`} className={styles.cardLink}>{arrival.villa.name}</Link></h3><time>{arrival.time}</time></div>
        <p>{arrival.guest}, {count(arrival.partySize, 'guest')}, {count(arrival.nights, 'night')}</p>
        <p className={styles.transfer}>{arrival.transfer ?? 'No transfer booked'}</p>
      </div>
    </li>
  );
}
