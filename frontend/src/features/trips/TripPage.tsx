import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import type { Trip, TripStatus } from '../../api/types';
import { Photo } from '../../components/Photo';
import { useToast } from '../../components/Toast';
import { Button, ButtonLink, Dialog, LoadError, Loading, PageHead, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { dateRange, moment, today, weekdayDate } from '../../lib/dates';
import { euros } from '../../lib/money';
import { useFlags } from '../admin/FlagsContext';
import { useUser } from '../auth/AuthContext';
import { can, canEditTrip } from '../auth/permissions';
import { PaymentDialog } from '../finance/PaymentDialog';
import { PaymentBadge } from '../finance/PaymentBadge';
import { TransferDialog } from '../transport/TransferDialog';
import { StatusBadge, statusNames } from './status';
import styles from './TripPage.module.css';

const nextStep: Partial<Record<TripStatus, { to: TripStatus; label: string; done: string }>> = {
  ENQUIRY: { to: 'CONFIRMED', label: 'Confirm trip', done: 'Trip confirmed' },
  CONFIRMED: { to: 'IN_HOUSE', label: 'Check in guests', done: 'Guests checked in' },
  IN_HOUSE: { to: 'COMPLETED', label: 'Check out guests', done: 'Guests checked out' },
};

export function TripPage() {
  const { id = '' } = useParams();
  const user = useUser();
  const { isOn } = useFlags();
  const { say, fail } = useToast();
  const trip = useLoad(useCallback(() => api.getTrip(id), [id]));
  const transfers = useLoad(useCallback(() => api.getTransfers(id), [id]));
  const payments = useLoad(useCallback(() => api.getPayments(id), [id]));
  const [dialog, setDialog] = useState<'cancel' | 'payment' | 'transfer' | null>(null);
  const [moving, setMoving] = useState(false);
  const close = useCallback(() => setDialog(null), []);

  if (trip.failed) return <LoadError wholePage what="this trip" onRetry={trip.reload} />;
  if (!trip.data) return <Loading what="the trip" />;
  const t = trip.data;
  const editable = canEditTrip(user, t);
  const step = nextStep[t.status];
  const tooEarly = t.status === 'CONFIRMED' && t.start > today();
  const open = t.status === 'ENQUIRY' || t.status === 'CONFIRMED';
  const due = t.quote.totalCents - t.paidCents;

  async function move(status: TripStatus, message: string) {
    setMoving(true);
    try {
      trip.setData(await api.moveTrip(t.id, status));
      say(message);
    } catch (error) { fail(error); } finally { setMoving(false); }
  }

  return (
    <>
      <PageHead title={t.villa.name} back={{ to: '/trips', label: 'All trips' }}
        lead={<>{t.ref}, {dateRange(t.start, t.end)} <StatusBadge status={t.status} /></>}>
        {editable && t.status !== 'CANCELLED' && t.status !== 'COMPLETED' && <ButtonLink to={`/trips/${t.id}/edit`}>Edit</ButtonLink>}
        {editable && step && !tooEarly && <Button tone="primary" disabled={moving} onClick={() => move(step.to, step.done)}>{step.label}</Button>}
      </PageHead>

      <div className={ui.split}>
        <div className={ui.stack}>
          <section className={`${ui.panel} ${styles.summary}`} aria-label="Stay">
            <Photo name={t.villa.photo} alt={t.villa.name} sizes="(min-width: 700px) 280px, 100vw" />
            <dl className={ui.facts}>
              <div><dt>Guest</dt><dd><Link to={`/contacts/${t.guestId}`}>{t.guestName}</Link></dd></div>
              <div><dt>Party</dt><dd>{t.partySize} guests</dd></div>
              <div><dt>Arrives</dt><dd>{weekdayDate(t.start)}, {t.arrives}</dd></div>
              <div><dt>Departs</dt><dd>{weekdayDate(t.end)}, {t.departs}</dd></div>
              <div><dt>Concierge</dt><dd>{t.conciergeName}</dd></div>
              <div><dt>Villa</dt><dd><Link to={`/villas/${t.villa.id}`}>{t.villa.place}</Link></dd></div>
            </dl>
            {t.notes && <p className={styles.notes}>{t.notes}</p>}
          </section>

          {isOn('transfers') && (
            <section className={ui.panel} aria-labelledby="transfers">
              <h2 id="transfers">Transfers</h2>
              {transfers.failed ? <LoadError what="the transfers" onRetry={transfers.reload} /> : (
                <ul className={ui.lines}>
                  {transfers.data?.map((r) => (
                    <li key={r.id}><div>{r.pickup} to {r.dropoff}<small>{r.vehicleName}</small></div><span>{weekdayDate(r.date)}, {r.from}</span></li>
                  ))}
                  {transfers.data?.length === 0 && <li className={ui.muted}>No transfers booked for this trip.</li>}
                </ul>
              )}
              {editable && t.status !== 'CANCELLED' && t.status !== 'COMPLETED' && <Button onClick={() => setDialog('transfer')}>Book a transfer</Button>}
            </section>
          )}

          <section className={ui.panel} aria-labelledby="timeline">
            <h2 id="timeline">Timeline</h2>
            <ol className={styles.timeline}>
              {t.history.map((entry, i) => (
                <li key={i} data-status={entry.status}>
                  <strong>{statusNames[entry.status]}</strong>
                  <span>{moment(entry.at)}, {entry.by}</span>
                  {entry.note && <span>{entry.note}</span>}
                </li>
              ))}
            </ol>
            {editable && open && <Button tone="danger" onClick={() => setDialog('cancel')}>Cancel trip</Button>}
          </section>
        </div>

        <div className={ui.stack}>
          <section className={ui.panel} aria-labelledby="price">
            <h2 id="price">Price</h2>
            <ul className={ui.lines}>
              {t.quote.lines.map((line) => <li key={line.label}><div>{line.label}<small>{line.detail}</small></div><span>{euros(line.cents)}</span></li>)}
              <li className={ui.total}><span>Total</span><span>{euros(t.quote.totalCents)}</span></li>
              <li><span>Paid</span><span>{euros(t.paidCents)}</span></li>
              <li className={ui.total}><span>Still to pay</span><span>{euros(t.status === 'CANCELLED' ? 0 : due)}</span></li>
            </ul>
          </section>
          {isOn('payments') && (
            <section className={ui.panel} aria-labelledby="payments">
              <h2 id="payments">Payments</h2>
              {payments.failed ? <LoadError what="the payments" onRetry={payments.reload} /> : (
                <ul className={ui.lines}>
                  {payments.data?.map((p) => <li key={p.id}><div>{euros(p.cents)}<small>{moment(p.at)}, {p.reference}</small></div><PaymentBadge status={p.status} /></li>)}
                  {payments.data?.length === 0 && <li className={ui.muted}>Nothing paid yet.</li>}
                </ul>
              )}
              {can(user, 'payments.take') && due > 0 && t.status !== 'CANCELLED' && <Button onClick={() => setDialog('payment')}>Take test payment</Button>}
            </section>
          )}
        </div>
      </div>

      <Dialog title="Cancel this trip?" open={dialog === 'cancel'} onClose={close}>
        <CancelForm trip={t} onDone={(changed) => { trip.setData(changed); close(); say('Trip cancelled'); }} onKeep={close} />
      </Dialog>
      <PaymentDialog trip={t} open={dialog === 'payment'} onClose={close} onDone={() => { trip.reload(); payments.reload(); }} />
      <TransferDialog trip={t} open={dialog === 'transfer'} onClose={close} onDone={transfers.reload} />
    </>
  );
}

function CancelForm({ trip, onDone, onKeep }: { trip: Trip; onDone: (trip: Trip) => void; onKeep: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ reason: '' },
    (v) => ({ reason: !v.reason.trim() && 'Write a short reason, so the team knows why.' }),
    async (v) => onDone(await api.moveTrip(trip.id, 'CANCELLED', v.reason.trim())));
  return (
    <form ref={form} onSubmit={submit} noValidate>
      <p>{trip.ref} for {trip.guestName}. The villa becomes free for these dates. A cancelled trip can’t be reopened.</p>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Reason" value={values.reason} onChange={set('reason')} error={errors.reason} maxLength={200} />
      <div className={ui.dialogActions}>
        <Button onClick={onKeep}>Keep trip</Button>
        <Button tone="danger" type="submit" disabled={busy}>Cancel trip</Button>
      </div>
    </form>
  );
}
