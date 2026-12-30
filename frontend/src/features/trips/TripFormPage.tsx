import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '../../api';
import type { Contact, Quote, Trip, TripInput, User, Villa } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Button, ButtonLink, LoadError, Loading, PageHead, SelectField, TextArea, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { addDays, today } from '../../lib/dates';
import { euros } from '../../lib/money';
import { useUser } from '../auth/AuthContext';
import { can, canEditTrip } from '../auth/permissions';
import { NoAccess } from '../../app/NoAccess';

interface Choices { villas: Villa[]; guests: Contact[]; concierges: Pick<User, 'id' | 'name'>[]; trip: Trip | null }

export function TripFormPage() {
  const { id } = useParams();
  const user = useUser();
  const choices = useLoad(useCallback(async (): Promise<Choices> => {
    const [villas, guests, concierges, trip] = await Promise.all([
      api.getVillas(), api.getContacts('GUEST'), api.getConcierges(), id ? api.getTrip(id) : null,
    ]);
    return { villas, guests, concierges, trip };
  }, [id]));

  if (!id && !can(user, 'trips.create')) return <NoAccess />;
  if (choices.failed) return <LoadError wholePage what="the trip form" onRetry={choices.reload} />;
  if (!choices.data) return <Loading what="the trip form" />;
  if (choices.data.trip && !canEditTrip(user, choices.data.trip)) return <NoAccess />;
  return <TripForm {...choices.data} />;
}

function TripForm({ villas, guests, concierges, trip }: Choices) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useUser();
  const { say } = useToast();
  const back = trip ? { to: `/trips/${trip.id}`, label: trip.ref } : { to: '/trips', label: 'All trips' };

  const { values, errors, busy, set, submit, form } = useForm({
    villaId: trip?.villa.id ?? params.get('villa') ?? '',
    guestId: trip?.guestId ?? '',
    conciergeId: trip?.conciergeId ?? '',
    partySize: String(trip?.partySize ?? params.get('guests') ?? 2),
    start: trip?.start ?? params.get('start') ?? addDays(today(), 7),
    end: trip?.end ?? params.get('end') ?? addDays(today(), 14),
    arrives: trip?.arrives ?? '16:00',
    departs: trip?.departs ?? '10:00',
    notes: trip?.notes ?? '',
  }, (v) => ({
    villaId: !v.villaId && 'Choose a villa.',
    guestId: !v.guestId && 'Choose the lead guest.',
    conciergeId: !v.conciergeId && 'Choose who looks after this trip.',
    partySize: !(Number.isInteger(Number(v.partySize)) && Number(v.partySize) >= 1) && 'Enter the number of guests.',
    start: (!v.start && 'Choose the arrival date.') || (!trip && v.start < today() && 'The arrival can’t be in the past.'),
    end: (!v.end && 'Choose the departure date.') || (v.end <= v.start && 'The departure must be after the arrival.'),
    arrives: !v.arrives && 'Enter a time.',
    departs: !v.departs && 'Enter a time.',
  }), async (v) => {
    const input: TripInput = { ...v, partySize: Number(v.partySize), notes: v.notes.trim() };
    const saved = await api.saveTrip(input, trip?.id);
    say(trip ? 'Trip saved' : `Trip ${saved.ref} created`);
    navigate(`/trips/${saved.id}`);
  });

  const quote = useQuote(values.villaId, values.start, values.end, Number(values.partySize));
  const villa = villas.find((v) => v.id === values.villaId);
  const pick = (label: string, list: { id: string; name: string }[]) => [{ value: '', label }, ...list.map((x) => ({ value: x.id, label: x.name }))];

  return (
    <>
      <PageHead title={trip ? 'Edit trip' : 'New trip'} back={back} />
      <div className={ui.split}>
        <form ref={form} className={ui.form} onSubmit={submit} noValidate>
          {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
          <fieldset className={ui.group}>
            <legend>Villa and dates</legend>
            <SelectField label="Villa" value={values.villaId} onChange={set('villaId')} error={errors.villaId} options={pick('Choose a villa', villas)}
              hint={villa && `${villa.place}. Sleeps up to ${villa.maxGuests}.`} />
            <div className={ui.pair}>
              <TextField label="Arrival date" type="date" value={values.start} onChange={set('start')} error={errors.start} />
              <TextField label="Arrival time" type="time" value={values.arrives} onChange={set('arrives')} error={errors.arrives} />
              <TextField label="Departure date" type="date" min={values.start} value={values.end} onChange={set('end')} error={errors.end} />
              <TextField label="Departure time" type="time" value={values.departs} onChange={set('departs')} error={errors.departs} />
            </div>
          </fieldset>
          <fieldset className={ui.group}>
            <legend>People</legend>
            <div className={ui.pair}>
              <SelectField label="Lead guest" value={values.guestId} onChange={set('guestId')} error={errors.guestId} options={pick('Choose a guest', guests)} />
              <TextField label="Number of guests" type="number" min={1} max={40} inputMode="numeric" value={values.partySize} onChange={set('partySize')} error={errors.partySize} />
              <SelectField label="Concierge" disabled={!can(user, 'trips.editAny')} value={values.conciergeId} onChange={set('conciergeId')} error={errors.conciergeId} options={pick('Choose a colleague', concierges)} />
            </div>
          </fieldset>
          <TextArea label="Notes" value={values.notes} onChange={set('notes')} maxLength={1000} hint="Allergies, special requests or anything the team should know." />
          <div className={ui.actions}>
            <Button tone="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : trip ? 'Save changes' : 'Create trip'}</Button>
            <ButtonLink to={back.to}>Discard</ButtonLink>
          </div>
        </form>
        <aside className={ui.panel} aria-label="Price">
          <h2>Price</h2>
          {quote ? (
            <ul className={ui.lines}>
              {quote.lines.map((line) => <li key={line.label}><div>{line.label}<small>{line.detail}</small></div><span>{euros(line.cents)}</span></li>)}
              <li className={ui.total}><span>Total</span><span>{euros(quote.totalCents)}</span></li>
            </ul>
          ) : <p className={ui.muted}>Choose a villa and valid dates to see the price with taxes and fees.</p>}
        </aside>
      </div>
    </>
  );
}

function useQuote(villaId: string, start: string, end: string, partySize: number) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const ready = villaId && start && end > start && partySize >= 1;
  useEffect(() => {
    if (!ready) return;
    let current = true;
    api.getQuote({ villaId, start, end, partySize }).then((q) => current && setQuote(q), () => current && setQuote(null));
    return () => { current = false; };
  }, [ready, villaId, start, end, partySize]);
  return ready ? quote : null;
}
