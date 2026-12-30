import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import type { Dashboard } from '../../api/types';
import { Photo } from '../../components/Photo';
import { useAuth } from '../auth/AuthContext';
import styles from './DashboardPage.module.css';
import { Movements } from './Movements';
import { Occupancy } from './Occupancy';
import { count, greeting, longDate, occupancyTonight } from './summary';
import { Tasks } from './Tasks';

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api.getDashboard().then(setData, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  async function toggleTask(id: string, done: boolean) {
    const mark = (value: boolean) => setData((d) => d && { ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: value } : t)) });
    mark(done);
    try {
      await api.setTaskDone(id, done);
    } catch {
      mark(!done);
    }
  }

  const now = new Date();
  const pending = data?.tasks.filter((t) => !t.done).length;

  return (
    <>
      <section className={styles.hero}>
        <Photo name="infinity-pool" alt="An infinity pool looking over a calm bay at dusk" sizes="100vw" className={styles.heroPhoto} priority />
        <div className={styles.heroText}>
          <p>{longDate(now)}</p>
          <h1>{greeting(now)}, {user?.name.split(' ')[0]}</h1>
        </div>
      </section>

      {failed ? (
        <div className={styles.notice} role="alert">
          <h2>Today’s plan didn’t load</h2>
          <p>Check your connection, then try again. Nothing has been lost.</p>
          <button type="button" className={styles.retry} onClick={load}>Try again</button>
        </div>
      ) : (
        <div className={styles.body} aria-busy={!data}>
          <dl className={styles.figures}>
            <Figure label="Arrivals today" value={data?.arrivals.length} note={data?.arrivals[0] && `First at ${data.arrivals[0].time}`} />
            <Figure label="Departures today" value={data?.departures.length} note={data?.departures[0] && `First at ${data.departures[0].time}`} />
            <Figure label="Active trips" value={data?.activeTrips} note={data && 'Including tonight’s arrivals'} />
            <Figure label="Occupancy tonight" value={data && `${occupancyTonight(data.week)}%`}
              note={data && `${data.week.filter((v) => v.booked[0]).length} of ${count(data.week.length, 'villa')}`} />
            <Figure label="Pending tasks" value={pending} note={data && `${data.tasks.filter((t) => t.urgent && !t.done).length} urgent`} />
          </dl>

          {data ? (
            <>
              <Movements arrivals={data.arrivals} departures={data.departures} />
              <Occupancy week={data.week} today={now} />
              <Tasks tasks={data.tasks} onToggle={toggleTask} />
            </>
          ) : (
            <div className={styles.skeleton}>
              <span className="visually-hidden" role="status">Loading today’s plan</span>
              <i className={styles.boneTitle} /><i /><i /><i />
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Figure({ label, value, note }: { label: string; value?: number | string | null; note?: string | null | false }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={styles.value}>{value ?? <i className={styles.bone} />}</dd>
      <dd className={styles.note}>{note || '\u00a0'}</dd>
    </div>
  );
}
