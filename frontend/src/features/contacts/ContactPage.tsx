import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import { ButtonLink, LoadError, Loading, PageHead, ui } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { dateRange } from '../../lib/dates';
import { StatusBadge } from '../trips/status';

const kinds = { GUEST: 'Guest', OWNER: 'Owner', BOTH: 'Guest and owner' };

export function ContactPage() {
  const { id = '' } = useParams();
  const contact = useLoad(useCallback(() => api.getContact(id), [id]));
  const trips = useLoad(useCallback(() => api.getContactTrips(id), [id]));
  const villas = useLoad(useCallback(async () => (await api.getVillas()).filter((v) => v.ownerId === id), [id]));
  if (contact.failed) return <LoadError wholePage what="this contact" onRetry={contact.reload} />;
  if (!contact.data) return <Loading what="the contact" />;
  const c = contact.data;
  const hidden = <span className={ui.muted}>Hidden for your role</span>;
  return (
    <>
      <PageHead title={c.name} lead={`${kinds[c.kind]}, ${c.country}`} back={c.kind === 'OWNER' ? { to: '/contacts/owners', label: 'All owners' } : { to: '/contacts/guests', label: 'All guests' }}>
        <ButtonLink to={`/contacts/${c.id}/edit`}>Edit</ButtonLink>
      </PageHead>
      <div className={ui.split}>
        <div className={ui.stack}>
          <section className={ui.panel} aria-labelledby="details"><h2 id="details">Details</h2>
            <dl className={ui.facts} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))' }}>
              <div><dt>Email</dt><dd>{c.email}</dd></div>
              <div><dt>Phone</dt><dd>{c.phone}</dd></div>
              <div><dt>ID document</dt><dd>{c.idDocument === null ? hidden : c.idDocument || 'Not recorded'}</dd></div>
              <div><dt>Home address</dt><dd>{c.homeAddress === null ? hidden : c.homeAddress || 'Not recorded'}</dd></div>
            </dl>
          </section>
          {c.kind !== 'OWNER' && (
            <section className={ui.panel} aria-labelledby="history"><h2 id="history">Booking history</h2>
              {trips.failed ? <LoadError what="the trips" onRetry={trips.reload} /> : (
                <ul className={ui.lines}>
                  {trips.data?.map((t) => <li key={t.id}><div><Link to={`/trips/${t.id}`}>{t.villa.name}</Link><small>{dateRange(t.start, t.end)}, {t.ref}</small></div><StatusBadge status={t.status} /></li>)}
                  {trips.data?.length === 0 && <li className={ui.muted}>No trips yet.</li>}
                </ul>
              )}
            </section>
          )}
          {c.kind !== 'GUEST' && (
            <section className={ui.panel} aria-labelledby="owned"><h2 id="owned">Villas owned</h2>
              <ul className={ui.lines}>
                {villas.data?.map((v) => <li key={v.id}><div><Link to={`/villas/${v.id}`}>{v.name}</Link><small>{v.place}</small></div></li>)}
                {villas.data?.length === 0 && <li className={ui.muted}>No villas linked yet.</li>}
              </ul>
            </section>
          )}
        </div>
        <div className={ui.stack}>
          <section className={ui.panel} aria-labelledby="preferences"><h2 id="preferences">Preferences</h2>
            {c.preferences.length ? <ul className={ui.tags}>{c.preferences.map((p) => <li key={p}>{p}</li>)}</ul> : <p className={ui.muted}>None noted yet.</p>}
          </section>
          {c.notes && <section className={ui.panel} aria-labelledby="notes"><h2 id="notes">Notes</h2><p>{c.notes}</p></section>}
        </div>
      </div>
    </>
  );
}
