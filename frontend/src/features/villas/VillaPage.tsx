import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import type { Villa } from '../../api/types';
import { Photo } from '../../components/Photo';
import { useToast } from '../../components/Toast';
import { Button, ButtonLink, Dialog, LoadError, Loading, PageHead, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { addDays, dateRange, today } from '../../lib/dates';
import { euros } from '../../lib/money';
import { useFlags } from '../admin/FlagsContext';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';
import { StatusBadge } from '../trips/status';
import { MapView } from './MapView';
import styles from './villas.module.css';

export function VillaPage() {
  const { id = '' } = useParams();
  const user = useUser();
  const { isOn } = useFlags();
  const { say, fail } = useToast();
  const [shown, setShown] = useState(0);
  const [closing, setClosing] = useState(false);
  const stopClosing = useCallback(() => setClosing(false), []);
  const villa = useLoad(useCallback(() => api.getVilla(id), [id]));
  const trips = useLoad(useCallback(async () => (await api.getTripsBetween(today(), addDays(today(), 60))).filter((t) => t.villa.id === id), [id]));

  if (villa.failed) return <LoadError wholePage what="this villa" onRetry={villa.reload} />;
  if (!villa.data) return <Loading what="the villa" />;
  const v = villa.data;
  const editable = can(user, 'villas.edit');

  async function reopen(blockId: string) {
    try { villa.setData(await api.removeBlock(v.id, blockId)); say('Dates reopened'); } catch (error) { fail(error); }
  }

  return (
    <>
      <PageHead title={v.name} lead={v.place} back={{ to: '/villas', label: 'All villas' }}>
        {editable && <ButtonLink to={`/villas/${v.id}/edit`}>Edit</ButtonLink>}
        {can(user, 'trips.create') && <ButtonLink tone="primary" to={`/trips/new?villa=${v.id}`}>Book this villa</ButtonLink>}
      </PageHead>
      <div className={ui.split}>
        <div>
          <div className={styles.gallery}>
            <Photo name={v.gallery[shown]} alt={`${v.name}, photo ${shown + 1} of ${v.gallery.length}`} sizes="(min-width: 1000px) 62vw, 100vw" className={styles.main} priority />
            {v.gallery.length > 1 && (
              <div className={styles.thumbs}>
                {v.gallery.map((photo, i) => (
                  <button key={photo} type="button" aria-pressed={i === shown} aria-label={`Show photo ${i + 1}`} onClick={() => setShown(i)}><Photo name={photo} alt="" sizes="200px" /></button>
                ))}
              </div>
            )}
          </div>
          <div className={ui.stack}>
            <section className={ui.panel}>
              <p style={{ marginBottom: '1.4rem', maxWidth: '65ch' }}>{v.description}</p>
              <dl className={ui.facts}>
                <div><dt>Sleeps</dt><dd>{v.maxGuests}</dd></div>
                <div><dt>Bedrooms</dt><dd>{v.bedrooms}</dd></div>
                <div><dt>Bathrooms</dt><dd>{v.bathrooms}</dd></div>
                <div><dt>Nightly rate</dt><dd>{euros(v.nightlyCents)}</dd></div>
                <div><dt>Owner</dt><dd><Link to={`/contacts/${v.ownerId}`}>{v.ownerName}</Link></dd></div>
              </dl>
            </section>
            <section className={ui.panel} aria-labelledby="amenities"><h2 id="amenities">Amenities</h2><ul className={ui.tags}>{v.amenities.map((a) => <li key={a}>{a}</li>)}</ul></section>
          </div>
        </div>
        <div className={ui.stack}>
          <section className={ui.panel} aria-labelledby="stays">
            <h2 id="stays">Next 60 days</h2>
            {trips.failed ? <LoadError what="the stays" onRetry={trips.reload} /> : (
              <ul className={ui.lines}>
                {trips.data?.map((t) => <li key={t.id}><div><Link to={`/trips/${t.id}`}>{t.guestName}</Link><small>{dateRange(t.start, t.end)}</small></div><StatusBadge status={t.status} /></li>)}
                {trips.data?.length === 0 && <li className={ui.muted}>No stays booked.</li>}
              </ul>
            )}
          </section>
          <section className={ui.panel} aria-labelledby="closed">
            <h2 id="closed">Closed dates</h2>
            <ul className={ui.lines}>
              {v.blocks.map((b) => (
                <li key={b.id}><div>{b.reason}<small>{dateRange(b.start, b.end)}</small></div>
                  {editable && <Button tone="quiet" onClick={() => reopen(b.id)} aria-label={`Reopen ${dateRange(b.start, b.end)}`}>Reopen</Button>}</li>
              ))}
              {v.blocks.length === 0 && <li className={ui.muted}>Open for booking every day.</li>}
            </ul>
            {editable && <Button onClick={() => setClosing(true)}>Close dates</Button>}
          </section>
          {isOn('villa-map') && <section className={ui.panel} aria-labelledby="location"><h2 id="location">Location</h2><p style={{ marginBottom: '1rem' }}>{v.address}</p><MapView villas={[v]} /></section>}
        </div>
      </div>
      <Dialog title="Close dates" open={closing} onClose={stopClosing}>
        <BlockForm villa={v} onDone={(changed) => { villa.setData(changed); stopClosing(); say('Dates closed'); }} />
      </Dialog>
    </>
  );
}

function BlockForm({ villa, onDone }: { villa: Villa; onDone: (villa: Villa) => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ start: today(), end: addDays(today(), 3), reason: '' },
    (v) => ({ start: !v.start && 'Choose a date.', end: v.end <= v.start && 'The reopening day must be after the first day.', reason: !v.reason.trim() && 'Write a reason, such as pool repair.' }),
    async (v) => onDone(await api.addBlock(villa.id, { ...v, reason: v.reason.trim() })));
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <div className={ui.pair}>
        <TextField label="Closed from" type="date" value={values.start} onChange={set('start')} error={errors.start} />
        <TextField label="Open again on" type="date" min={values.start} value={values.end} onChange={set('end')} error={errors.end} />
      </div>
      <TextField label="Reason" value={values.reason} onChange={set('reason')} error={errors.reason} maxLength={120} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>Close dates</Button></div>
    </form>
  );
}
