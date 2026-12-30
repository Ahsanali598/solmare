import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import type { Payment } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Button, DataTable, Dialog, Empty, LoadError, Loading, PageHead, SelectField, ui, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { moment } from '../../lib/dates';
import { euros } from '../../lib/money';
import { PaymentBadge } from './PaymentBadge';

export function PaymentsPage() {
  const { say, fail } = useToast();
  const payments = useLoad(useCallback(() => api.getPayments(), []));
  const [status, setStatus] = useState('');
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const close = useCallback(() => setRefunding(null), []);
  const rows = payments.data?.filter((p) => !status || p.status === status);
  const columns: Column<Payment>[] = [
    { label: 'Date', cell: (p) => <>{moment(p.at)}<small>{p.by}</small></> },
    { label: 'Trip', cell: (p) => <><Link to={`/trips/${p.tripId}`}>{p.tripRef}</Link><small>{p.guestName}</small></> },
    { label: 'Reference', cell: (p) => p.reference },
    { label: 'Result', cell: (p) => <PaymentBadge status={p.status} /> },
    { label: 'Amount', right: true, cell: (p) => euros(p.cents) },
    { label: 'Actions', cell: (p) => p.status === 'SUCCEEDED' ? <Button tone="quiet" onClick={() => setRefunding(p)} aria-label={`Refund ${euros(p.cents)} for ${p.tripRef}`}>Refund</Button> : <span className={ui.muted}>None</span> },
  ];
  async function refund() {
    try { await api.refundPayment(refunding!.id); say('Test payment refunded'); payments.reload(); } catch (error) { fail(error); }
    close();
  }
  return (
    <>
      <PageHead title="Payments" lead="Simulated payments only. Take a new one from a trip’s page." />
      <div className={ui.filters}><SelectField label="Result" value={status} onChange={setStatus} options={[{ value: '', label: 'All results' }, { value: 'SUCCEEDED', label: 'Paid' }, { value: 'DECLINED', label: 'Declined' }, { value: 'REFUNDED', label: 'Refunded' }]} /></div>
      {payments.failed ? <LoadError what="the payments" onRetry={payments.reload} /> : !rows ? <Loading what="payments" />
        : rows.length === 0 ? <Empty title="No payments here"><p>Payments appear once one is taken from a trip.</p></Empty>
        : <DataTable caption="Payments" columns={columns} rows={rows} />}
      <Dialog title="Refund this payment?" open={refunding !== null} onClose={close}>
        {refunding && <><p>{euros(refunding.cents)} for {refunding.tripRef}, {refunding.guestName}. The trip will show this amount as unpaid again.</p>
          <div className={ui.dialogActions}><Button onClick={close}>Keep payment</Button><Button tone="danger" onClick={refund}>Refund payment</Button></div></>}
      </Dialog>
    </>
  );
}
