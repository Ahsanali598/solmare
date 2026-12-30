import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api';
import type { Trip } from '../../api/types';
import { Button, ButtonLink, DataTable, Empty, LoadError, Loading, PageHead, SelectField, TextField, ui, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { dateRange } from '../../lib/dates';
import { euros } from '../../lib/money';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';
import { StatusBadge, statusNames } from './status';

const columns: Column<Trip>[] = [
  { label: 'Trip', cell: (t) => <Link to={`/trips/${t.id}`}>{t.ref}</Link> },
  { label: 'Guest', cell: (t) => <>{t.guestName}<small>{t.partySize} guests</small></> },
  { label: 'Villa', cell: (t) => <>{t.villa.name}<small>{t.villa.place}</small></> },
  { label: 'Dates', cell: (t) => <>{dateRange(t.start, t.end)}<small>{t.quote.nights} nights</small></> },
  { label: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
  { label: 'Total', right: true, cell: (t) => euros(t.quote.totalCents) },
];

export function TripsPage() {
  const user = useUser();
  // Filters live in the address, so they survive Back and can be shared.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const status = params.get('status') ?? '';
  const villaId = params.get('villa') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [typed, setTyped] = useState(search);

  const trips = useLoad(useCallback(() => api.getTrips({ search, status, villaId, page }), [search, status, villaId, page]));
  const villas = useLoad(useCallback(() => api.getVillas(), []));

  const filter = (key: string, value: string) => setParams((old) => {
    if (value) old.set(key, value); else old.delete(key);
    if (key !== 'page') old.delete('page');
    return old;
  }, { replace: key !== 'page' });
  const clear = () => { setTyped(''); setParams({}); };
  const pages = trips.data ? Math.ceil(trips.data.total / trips.data.pageSize) : 1;

  return (
    <>
      <PageHead title="Trips" lead="Every stay, from first enquiry to departure.">
        {can(user, 'trips.create') && <ButtonLink tone="primary" to="/trips/new">New trip</ButtonLink>}
      </PageHead>
      <div className={ui.filters}>
        <TextField label="Search" type="search" className={ui.search} placeholder="Guest, villa or trip number" value={typed}
          onChange={(value) => { setTyped(value); filter('search', value); }} />
        <SelectField label="Status" value={status} onChange={(value) => filter('status', value)}
          options={[{ value: '', label: 'All statuses' }, ...Object.entries(statusNames).map(([value, label]) => ({ value, label }))]} />
        <SelectField label="Villa" value={villaId} onChange={(value) => filter('villa', value)}
          options={[{ value: '', label: 'All villas' }, ...(villas.data ?? []).map((v) => ({ value: v.id, label: v.name }))]} />
      </div>
      {trips.failed ? <LoadError what="the trips" onRetry={trips.reload} />
        : !trips.data ? <Loading what="trips" />
        : trips.data.items.length === 0 ? (
          <Empty title="No trips match">
            <p>Try another name, or clear the filters to see every trip.</p>
            <Button onClick={clear}>Clear filters</Button>
          </Empty>
        ) : (
          <>
            <p className="visually-hidden" role="status">{trips.data.total} trips found</p>
            <DataTable caption="Trips" columns={columns} rows={trips.data.items} />
            {pages > 1 && (
              <nav className={ui.pager} aria-label="Pages">
                <Button disabled={page <= 1} onClick={() => filter('page', String(page - 1))}>Previous</Button>
                <span>Page {page} of {pages}</span>
                <Button disabled={page >= pages} onClick={() => filter('page', String(page + 1))}>Next</Button>
              </nav>
            )}
          </>
        )}
    </>
  );
}
