import { useCallback, useState } from 'react';
import { api } from '../../api';
import type { CrmEntry } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Badge, Button, DataTable, Empty, LoadError, Loading, PageHead, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { moment } from '../../lib/dates';

const columns: Column<CrmEntry>[] = [
  { label: 'When', cell: (e) => moment(e.at) },
  { label: 'Contact', cell: (e) => e.contactName },
  { label: 'Result', cell: (e) => e.result === 'SYNCED' ? <Badge tone="good">Synced</Badge> : <Badge tone="bad">Failed</Badge> },
  { label: 'Detail', cell: (e) => e.detail },
];
export function CrmPage() {
  const { say, fail } = useToast();
  const log = useLoad(useCallback(() => api.getCrmLog(), []));
  const [busy, setBusy] = useState(false);
  async function sync() {
    setBusy(true);
    try { log.setData(await api.syncCrm()); say('Contacts synced'); } catch (error) { fail(error); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead title="CRM sync" lead="Copies contacts to a simulated CRM. No data leaves this app."><Button tone="primary" disabled={busy} onClick={sync}>{busy ? 'Syncing…' : 'Sync now'}</Button></PageHead>
      {log.failed ? <LoadError what="the sync log" onRetry={log.reload} /> : !log.data ? <Loading what="the sync log" />
        : log.data.length === 0 ? <Empty title="Nothing synced yet"><p>Run the first sync to copy your contacts.</p></Empty>
        : <DataTable caption="CRM sync log" columns={columns} rows={log.data} />}
    </>
  );
}
