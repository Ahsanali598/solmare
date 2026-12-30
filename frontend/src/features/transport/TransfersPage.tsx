import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import type { Transfer, Trip } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Button, DataTable, Dialog, Empty, LoadError, Loading, PageHead, ui, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { addDays, today, weekdayDate } from '../../lib/dates';
import { useUser } from '../auth/AuthContext';
import { canEditTrip } from '../auth/permissions';
import { TransferDialog } from './TransferDialog';

export function TransfersPage() {
  const user = useUser();
  const { say, fail } = useToast();
  const loaded = useLoad(useCallback(async () => {
    const [transfers, trips] = await Promise.all([api.getTransfers(), api.getTripsBetween(addDays(today(), -30), addDays(today(), 90))]);
    return { transfers, trips: new Map(trips.map((t): [string, Trip] => [t.id, t])) };
  }, []));
  const [editing, setEditing] = useState<Transfer | 'new' | null>(null);
  const [removing, setRemoving] = useState<Transfer | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const keep = useCallback(() => setRemoving(null), []);
  const editable = (r: Transfer) => { const trip = loaded.data?.trips.get(r.tripId); return !!trip && canEditTrip(user, trip); };

  const columns: Column<Transfer>[] = [
    { label: 'When', cell: (r) => <>{weekdayDate(r.date)}<small>{r.from} to {r.until}</small></> },
    { label: 'Route', cell: (r) => <>{r.pickup}<small>to {r.dropoff}</small></> },
    { label: 'Trip', cell: (r) => <><Link to={`/trips/${r.tripId}`}>{r.tripRef}</Link><small>{r.guestName}</small></> },
    { label: 'Vehicle', cell: (r) => r.vehicleName },
    { label: 'Actions', cell: (r) => editable(r) ? <div className={ui.actions} style={{ gap: 0 }}>
      <Button tone="quiet" onClick={() => setEditing(r)} aria-label={`Edit transfer for ${r.guestName}`}>Edit</Button>
      <Button tone="quiet" onClick={() => setRemoving(r)} aria-label={`Remove transfer for ${r.guestName}`}>Remove</Button></div> : <span className={ui.muted}>View only</span> },
  ];

  async function remove() {
    try { await api.removeTransfer(removing!.id); say('Transfer removed'); loaded.reload(); } catch (error) { fail(error); }
    keep();
  }

  return (
    <>
      <PageHead title="Transfers" lead="Airport, marina and day trips, linked to each stay."><Button tone="primary" onClick={() => setEditing('new')}>Book a transfer</Button></PageHead>
      {loaded.failed ? <LoadError what="the transfers" onRetry={loaded.reload} /> : !loaded.data ? <Loading what="transfers" />
        : loaded.data.transfers.length === 0 ? <Empty title="No transfers yet"><p>Book the first one to see it here and on the trip.</p></Empty>
        : <DataTable caption="Transfers" columns={columns} rows={loaded.data.transfers} />}
      <TransferDialog open={editing !== null} onClose={close} onDone={loaded.reload} transfer={editing && editing !== 'new' ? editing : undefined} />
      <Dialog title="Remove this transfer?" open={removing !== null} onClose={keep}>
        {removing && <><p>{removing.pickup} to {removing.dropoff}, {weekdayDate(removing.date)} at {removing.from}, for {removing.guestName}.</p>
          <div className={ui.dialogActions}><Button onClick={keep}>Keep transfer</Button><Button tone="danger" onClick={remove}>Remove transfer</Button></div></>}
      </Dialog>
    </>
  );
}
