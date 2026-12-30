import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import { Button, Empty, LoadError, Loading, PageHead, ui } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { addDays, dateRange, fromIso, nightsBetween, today, weekdayDate } from '../../lib/dates';
import styles from './CalendarPage.module.css';
import { StatusBadge, statusNames } from './status';

const DAYS = 28;
const mondayOf = (iso: string) => addDays(iso, -((fromIso(iso).getDay() + 6) % 7));

export function CalendarPage() {
  // Four weeks from this Monday, so the coming days are always in view, even at the end of a month.
  const [first, setFirst] = useState(() => mondayOf(today()));
  const end = addDays(first, DAYS);
  const loaded = useLoad(useCallback(async () => {
    const [villas, trips] = await Promise.all([api.getVillas(), api.getTripsBetween(first, end)]);
    return { villas, trips };
  }, [first, end]));
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(first, i));

  return (
    <>
      <PageHead title="Trip calendar" lead="Every stay, four weeks at a time. Select one to open the trip.">
        <Button onClick={() => setFirst(addDays(first, -DAYS))} aria-label="Previous four weeks"><ChevronLeft size={20} aria-hidden="true" /></Button>
        <Button onClick={() => setFirst(mondayOf(today()))}>Today</Button>
        <Button onClick={() => setFirst(addDays(first, DAYS))} aria-label="Next four weeks"><ChevronRight size={20} aria-hidden="true" /></Button>
      </PageHead>
      <h2 className={styles.month} aria-live="polite">{dateRange(first, addDays(end, -1))}</h2>
      {loaded.failed ? <LoadError what="the calendar" onRetry={loaded.reload} /> : !loaded.data ? <Loading what="the calendar" /> : (
        <>
          <div className={`${ui.panel} ${styles.grid}`} style={{ '--days': DAYS } as React.CSSProperties}>
            <div className={styles.row} aria-hidden="true">
              <span />
              {dates.map((d) => (
                <span key={d} className={styles.day} data-today={d === today()} data-weekend={[0, 6].includes(fromIso(d).getDay())}>
                  {fromIso(d).toLocaleDateString('en-GB', { weekday: 'narrow' })}<b>{fromIso(d).getDate()}</b>
                </span>
              ))}
            </div>
            <ul>
              {loaded.data.villas.map((villa) => (
                <li key={villa.id} className={styles.row}>
                  <Link to={`/villas/${villa.id}`} className={styles.villa}>{villa.name}</Link>
                  {villa.blocks.filter((b) => b.start < end && b.end > first).map((b) => (
                    <span key={b.id} className={styles.closed} style={place(b, first)} title={`Closed: ${b.reason}`}><span className="visually-hidden">Closed {dateRange(b.start, b.end)}: {b.reason}</span></span>
                  ))}
                  {loaded.data!.trips.filter((t) => t.villa.id === villa.id).map((t) => (
                    <Link key={t.id} to={`/trips/${t.id}`} className={styles.bar} data-status={t.status} style={place(t, first)}
                      title={`${t.guestName}, ${dateRange(t.start, t.end)}`}
                      aria-label={`${t.guestName}, ${dateRange(t.start, t.end)}, ${statusNames[t.status]}`}>
                      <span>{t.guestName}</span>
                    </Link>
                  ))}
                </li>
              ))}
            </ul>
            <p className={styles.key}><i data-status="ENQUIRY" /> Enquiry <i data-status="CONFIRMED" /> Confirmed <i data-status="IN_HOUSE" /> In house <i data-status="COMPLETED" /> Completed <i className={styles.closed} /> Closed</p>
          </div>

          {/* Phones get the same weeks as a list, because 28 columns do not fit. */}
          <ul className={styles.agenda}>
            {loaded.data.trips.map((t) => (
              <li key={t.id} className={ui.panel}>
                <Link to={`/trips/${t.id}`}><strong>{t.villa.name}</strong><span>{t.guestName}</span><span>{weekdayDate(t.start)} to {weekdayDate(t.end)}</span></Link>
                <StatusBadge status={t.status} />
              </li>
            ))}
            {loaded.data.trips.length === 0 && <li><Empty title="No stays in these weeks" /></li>}
          </ul>
        </>
      )}
    </>
  );
}

/** Bars run from the middle of the arrival day to the middle of the departure day. */
function place(stay: { start: string; end: string }, first: string): React.CSSProperties {
  const from = Math.max(0, nightsBetween(first, stay.start) + 0.5);
  const until = Math.min(DAYS, nightsBetween(first, stay.end) + 0.5);
  return { '--from': from, '--length': until - from } as React.CSSProperties;
}
