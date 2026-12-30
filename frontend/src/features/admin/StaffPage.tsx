import { useCallback, useState } from 'react';
import { api } from '../../api';
import type { Role, StaffAccount } from '../../api/types';
import { roleNames } from '../../app/navigation';
import { useToast } from '../../components/Toast';
import { Badge, Button, CheckField, DataTable, Dialog, Empty, LoadError, Loading, PageHead, SelectField, TextField, ui, type Column } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { moment } from '../../lib/dates';

export function StaffPage() {
  const { say } = useToast();
  const staff = useLoad(useCallback(() => api.getStaff(), []));
  const [editing, setEditing] = useState<StaffAccount | 'new' | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const columns: Column<StaffAccount>[] = [
    { label: 'Name', cell: (s) => <><strong>{s.name}</strong><small>{s.email}</small></> },
    { label: 'Role', cell: (s) => roleNames[s.role] },
    { label: 'Last sign-in', cell: (s) => s.lastSignIn ? moment(s.lastSignIn) : <span className={ui.muted}>Never</span> },
    { label: 'State', cell: (s) => s.active ? <Badge tone="good">Active</Badge> : <Badge>Turned off</Badge> },
    { label: 'Actions', cell: (s) => <Button tone="quiet" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>Edit</Button> },
  ];
  return (
    <>
      <PageHead title="Staff accounts" lead="Who can sign in, and what they may do."><Button tone="primary" onClick={() => setEditing('new')}>Add account</Button></PageHead>
      {staff.failed ? <LoadError what="the accounts" onRetry={staff.reload} /> : !staff.data ? <Loading what="accounts" />
        : staff.data.length === 0 ? <Empty title="No accounts" /> : <DataTable caption="Staff accounts" columns={columns} rows={staff.data} />}
      <Dialog title={editing === 'new' ? 'Add account' : 'Edit account'} open={editing !== null} onClose={close}>
        <StaffForm account={editing && editing !== 'new' ? editing : null} onDone={() => { close(); say('Account saved'); staff.reload(); }} />
      </Dialog>
    </>
  );
}

function StaffForm({ account, onDone }: { account: StaffAccount | null; onDone: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ name: account?.name ?? '', email: account?.email ?? '', role: (account?.role ?? 'CONCIERGE') as string, active: account?.active ?? true },
    (v) => ({ name: !v.name.trim() && 'Enter the full name.', email: !/^\S+@\S+\.\S+$/.test(v.email.trim()) && 'Enter a work email address.' }),
    async (v) => { await api.saveStaff({ name: v.name.trim(), email: v.email.trim(), role: v.role as Role, active: v.active }, account?.id); onDone(); });
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Full name" value={values.name} onChange={set('name')} error={errors.name} maxLength={100} />
      <TextField label="Work email" type="email" value={values.email} onChange={set('email')} error={errors.email} />
      <SelectField label="Role" value={values.role} onChange={set('role')} error={errors.role} options={Object.entries(roleNames).map(([value, label]) => ({ value, label }))} />
      <CheckField label="Can sign in" checked={values.active} onChange={set('active')} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>Save account</Button></div>
    </form>
  );
}
