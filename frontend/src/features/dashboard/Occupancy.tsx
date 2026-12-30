import type { VillaWeek } from '../../api/types';
import styles from './Occupancy.module.css';
import { occupancyThisWeek } from './summary';
import { VillaTurntable } from './VillaTurntable';

const dayAfter = (start: Date, days: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);

export function Occupancy({ week, today }: { week: VillaWeek[]; today: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => dayAfter(today, i));
  return (
    <section className={styles.section} aria-labelledby="occupancy-title">
      <VillaTurntable />
      <div>
        <h2 id="occupancy-title">The next seven nights</h2>
        <p className={styles.lead}>{occupancyThisWeek(week)}% of villa nights are booked.</p>
        <table className={styles.table}>
          <caption className="visually-hidden">Booked and free nights for each villa</caption>
          <thead>
            <tr>
              <th scope="col"><span className="visually-hidden">Villa</span></th>
              {days.map((day) => (
                <th scope="col" key={day.getTime()}>
                  <span aria-hidden="true">{day.toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
                  <b>{day.getDate()}</b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {week.map(({ villa, booked }) => (
              <tr key={villa.id}>
                <th scope="row">{villa.name}</th>
                {booked.map((isBooked, i) => (
                  <td key={i} data-booked={isBooked} data-first={isBooked && !booked[i - 1]} data-last={isBooked && !booked[i + 1]}>
                    <span className="visually-hidden">{isBooked ? 'Booked' : 'Free'}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.key} aria-hidden="true"><i data-booked="true" /> Booked <i /> Free</p>
      </div>
    </section>
  );
}
