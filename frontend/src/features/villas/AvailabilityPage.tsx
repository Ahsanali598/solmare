import { useState } from 'react';
import { api } from '../../api';
import type { Villa } from '../../api/types';
import { Button, Empty, PageHead, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { addDays, dateRange, today } from '../../lib/dates';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';
import { VillaGrid } from './VillasPage';

export function AvailabilityPage() {
  const user = useUser();
  const [result, setResult] = useState<{ villas: Villa[]; start: string; end: string; guests: string } | null>(null);
  const { values, errors, busy, set, submit, form } = useForm({ start: addDays(today(), 7), end: addDays(today(), 14), guests: '2' }, (v) => ({
    start: !v.start && 'Choose the arrival date.',
    end: (!v.end || v.end <= v.start) && 'The departure must be after the arrival.',
    guests: !(Number.isInteger(Number(v.guests)) && Number(v.guests) >= 1) && 'Enter the number of guests.',
  }), async (v) => setResult({ ...v, villas: await api.getFreeVillas(v.start, v.end, Number(v.guests)) }));

  return (
    <>
      <PageHead title="Find a free villa" lead="Enter the dates and party size to see every villa that is open and large enough." />
      <form ref={form} onSubmit={submit} noValidate>
        {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
        <div className={ui.filters} style={{ alignItems: 'flex-start' }}>
          <TextField label="Arrival" type="date" value={values.start} onChange={set('start')} error={errors.start} />
          <TextField label="Departure" type="date" min={values.start} value={values.end} onChange={set('end')} error={errors.end} />
          <TextField label="Guests" type="number" min={1} value={values.guests} onChange={set('guests')} error={errors.guests} />
        </div>
        <Button tone="primary" type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</Button>
      </form>
      <div role="status" style={{ margin: '2.5rem 0 1.5rem' }}>
        {result && result.villas.length > 0 && <h2>{result.villas.length} free, {dateRange(result.start, result.end)}</h2>}
        {result?.villas.length === 0 && <Empty title="No villa is free"><p>Every villa is booked, closed or too small. Try other dates or a smaller party.</p></Empty>}
      </div>
      {result && <VillaGrid villas={result.villas} linkTo={(v) => can(user, 'trips.create') ? `/trips/new?villa=${v.id}&start=${result.start}&end=${result.end}&guests=${result.guests}` : `/villas/${v.id}`} />}
    </>
  );
}
