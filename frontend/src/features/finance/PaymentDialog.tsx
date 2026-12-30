import { api } from '../../api';
import type { Trip } from '../../api/types';
import { RuleError } from '../../api/errors';
import { useToast } from '../../components/Toast';
import { Button, Dialog, SelectField, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { euros, inputEuros, parseEuros } from '../../lib/money';

export function PaymentDialog({ trip, open, onClose, onDone }: { trip: Trip; open: boolean; onClose: () => void; onDone: () => void }) {
  return <Dialog title="Take test payment" open={open} onClose={onClose}><PaymentForm trip={trip} onDone={onDone} onClose={onClose} /></Dialog>;
}

function PaymentForm({ trip, onDone, onClose }: { trip: Trip; onDone: () => void; onClose: () => void }) {
  const { say } = useToast();
  const due = trip.quote.totalCents - trip.paidCents;
  const { values, errors, busy, set, submit, form } = useForm({ amount: inputEuros(due), outcome: 'approve' }, (v) => {
    const cents = parseEuros(v.amount);
    return { amount: (!cents && 'Enter an amount such as 500 or 500.50.') || (cents! > due && `Enter an amount up to ${euros(due)}.`) };
  }, async (v) => {
    const payment = await api.takeTestPayment(trip.id, parseEuros(v.amount)!, v.outcome as 'approve' | 'decline');
    onDone();
    if (payment.status === 'DECLINED') throw new RuleError('The test bank declined this payment. Nothing was charged. Try again with another result.');
    onClose();
    say(`Test payment of ${euros(payment.cents)} taken`);
  });
  return (
    <form ref={form} onSubmit={submit} noValidate>
      <p>This is a simulation. No real money moves, so never enter card details anywhere in this app.</p>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Amount in euros" inputMode="decimal" value={values.amount} onChange={set('amount')} error={errors.amount} hint={`${euros(due)} still to pay for ${trip.ref}.`} />
      <SelectField label="Test bank result" value={values.outcome} onChange={set('outcome')} options={[{ value: 'approve', label: 'Approve the payment' }, { value: 'decline', label: 'Decline the payment' }]} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>{busy ? 'Contacting test bank…' : 'Take test payment'}</Button></div>
    </form>
  );
}
