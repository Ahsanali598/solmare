import { useCallback } from 'react';
import { api } from '../../api';
import type { Transfer, Trip, Vehicle } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Button, Dialog, LoadError, Loading, SelectField, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { addDays, dateRange, today } from '../../lib/dates';
import { useUser } from '../auth/AuthContext';
import { canEditTrip } from '../auth/permissions';

interface Props { open: boolean; onClose: () => void; onDone: () => void; /** Fixes the trip, when opened from a trip page. */ trip?: Trip; /** Set to change an existing transfer. */ transfer?: Transfer }

export function TransferDialog({ open, onClose, onDone, trip, transfer }: Props) {
  return (
    <Dialog title={transfer ? 'Edit transfer' : 'Book a transfer'} open={open} onClose={onClose}>
      <TransferLoader trip={trip} transfer={transfer} onDone={() => { onClose(); onDone(); }} />
    </Dialog>
  );
}

function TransferLoader({ trip, transfer, onDone }: Pick<Props, 'trip' | 'transfer' | 'onDone'>) {
  const user = useUser();
  const loaded = useLoad(useCallback(async () => {
    const [vehicles, trips] = await Promise.all([api.getVehicles(), trip ? [trip] : api.getTripsBetween(today(), addDays(today(), 90))]);
    return { vehicles: vehicles.filter((v) => v.inService), trips: trips.filter((t) => t.status !== 'COMPLETED' && canEditTrip(user, t)) };
  }, [trip, user]));
  if (loaded.failed) return <LoadError what="the vehicles" onRetry={loaded.reload} />;
  if (!loaded.data) return <Loading what="vehicles" />;
  if (!loaded.data.trips.length) return <p>No current or coming trips are assigned to you.</p>;
  return <TransferForm {...loaded.data} transfer={transfer} onDone={onDone} />;
}

function TransferForm({ vehicles, trips, transfer, onDone }: { vehicles: Vehicle[]; trips: Trip[]; transfer?: Transfer; onDone: () => void }) {
  const { say } = useToast();
  const first = trips[0];
  const { values, errors, busy, set, submit, form } = useForm({
    tripId: transfer?.tripId ?? (trips.length === 1 ? first.id : ''), vehicleId: transfer?.vehicleId ?? '',
    date: transfer?.date ?? (trips.length === 1 ? first.start : today()), from: transfer?.from ?? '15:00', until: transfer?.until ?? '16:00',
    pickup: transfer?.pickup ?? '', dropoff: transfer?.dropoff ?? (trips.length === 1 ? first.villa.name : ''),
  }, (v) => ({
    tripId: !v.tripId && 'Choose the trip.', vehicleId: !v.vehicleId && 'Choose a vehicle.', date: !v.date && 'Choose a day.',
    from: !v.from && 'Enter a time.', until: v.until <= v.from && 'The end must be after the start.',
    pickup: !v.pickup.trim() && 'Enter where the guests are collected.', dropoff: !v.dropoff.trim() && 'Enter where they are going.',
  }), async (v) => {
    await api.saveTransfer({ ...v, pickup: v.pickup.trim(), dropoff: v.dropoff.trim() }, transfer?.id);
    say(transfer ? 'Transfer saved' : 'Transfer booked');
    onDone();
  });
  const chosen = trips.find((t) => t.id === values.tripId);
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <SelectField label="Trip" value={values.tripId} onChange={set('tripId')} error={errors.tripId}
        options={[...(trips.length > 1 ? [{ value: '', label: 'Choose a trip' }] : []), ...trips.map((t) => ({ value: t.id, label: `${t.guestName}, ${t.villa.name}` }))]}
        hint={chosen && `${dateRange(chosen.start, chosen.end)}, ${chosen.partySize} guests`} />
      <SelectField label="Vehicle" value={values.vehicleId} onChange={set('vehicleId')} error={errors.vehicleId}
        options={[{ value: '', label: 'Choose a vehicle' }, ...vehicles.map((v) => ({ value: v.id, label: `${v.name}, ${v.seats} seats` }))]} />
      <TextField label="Day" type="date" min={chosen?.start} max={chosen?.end} value={values.date} onChange={set('date')} error={errors.date} />
      <div className={ui.pair}>
        <TextField label="Leaves at" type="time" value={values.from} onChange={set('from')} error={errors.from} />
        <TextField label="Vehicle free again at" type="time" value={values.until} onChange={set('until')} error={errors.until} />
        <TextField label="From" value={values.pickup} onChange={set('pickup')} error={errors.pickup} maxLength={100} />
        <TextField label="To" value={values.dropoff} onChange={set('dropoff')} error={errors.dropoff} maxLength={100} />
      </div>
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>{transfer ? 'Save changes' : 'Book transfer'}</Button></div>
    </form>
  );
}
