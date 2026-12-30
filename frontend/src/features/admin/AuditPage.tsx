import { useCallback, useState } from 'react';
import { api } from '../../api';
import type { AuditEntry } from '../../api/types';
import { Button, DataTable, Empty, LoadError, Loading, PageHead, TextField, ui, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { moment } from '../../lib/dates';

const columns: Column<AuditEntry>[] = [
  { label: 'When', cell: (a) => moment(a.at) },
  { label: 'Who', cell: (a) => a.who },
  { label: 'What', cell: (a) => <>{a.action}<small>{a.subject}</small></> },
  { label: 'Detail', cell: (a) => a.detail || <span className={ui.muted}>No detail</span> },
];
export function AuditPage() {
  const [search, setSearch] = useState('');
  const entries = useLoad(useCallback(() => api.getAudit(search), [search]));
  return (
    <>
      <PageHead title="Audit log" lead="Who changed what, and when. Entries can’t be edited or deleted." />
      <div className={ui.filters}><TextField label="Search" type="search" className={ui.search} placeholder="Person, trip or action" value={search} onChange={setSearch} /></div>
      {entries.failed ? <LoadError what="the audit log" onRetry={entries.reload} /> : !entries.data ? <Loading what="the audit log" />
        : entries.data.length === 0 ? <Empty title="No entries found">{search && <Button onClick={() => setSearch('')}>Clear search</Button>}</Empty>
        : <DataTable caption="Audit log" columns={columns} rows={entries.data} />}
    </>
  );
}
