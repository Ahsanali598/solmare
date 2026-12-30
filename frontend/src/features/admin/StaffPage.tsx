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
  const { say, fail } = useToast();
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const closeLink = useCallback(() => setLink(null), []);
  async function makeLink(account: StaffAccount) {
    try {
      // After the # sign, so the code never reaches a server log.
      setLink({ name: account.name, url: `${window.location.origin}/set-password#${await api.makePasswordLink(account.id)}` });
    } catch (error) { fail(error); }
  }
  const staff = useLoad(useCallback(() => api.getStaff(), []));
  const [editing, setEditing] = useState<StaffAccount | 'new' | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const columns: Column<StaffAccount>[] = [
    { label: 'Name', cell: (s) => <><strong>{s.name}</strong><small>{s.email}</small></> },
    { label: 'Role', cell: (s) => roleNames[s.role] },
    { label: 'Last sign-in', cell: (s) => s.lastSignIn ? moment(s.lastSignIn) : <span className={ui.muted}>Never</span> },
    { label: 'State', cell: (s) => s.active ? <Badge tone="good">Active</Badge> : s.awaitingApproval ? <Badge tone="warm">Waiting for approval</Badge> : <Badge>Turned off</Badge> },
    { label: 'Actions', cell: (s) => <div className={ui.actions} style={{ gap: 0 }}>
      <Button tone="quiet" onClick={() => setEditing(s)} aria-label={`${s.awaitingApproval ? 'Review' : 'Edit'} ${s.name}`}>{s.awaitingApproval ? 'Review' : 'Edit'}</Button>
      {s.active && <Button tone="quiet" onClick={() => makeLink(s)} aria-label={`Password link for ${s.name}`}>Password link</Button>}</div> },
  ];
  return (
    <>
      <PageHead title="Staff accounts" lead="Who can sign in, and what they may do."><Button tone="primary" onClick={() => setEditing('new')}>Add account</Button></PageHead>
      {staff.failed ? <LoadError what="the accounts" onRetry={staff.reload} /> : !staff.data ? <Loading what="accounts" />
        : staff.data.length === 0 ? <Empty title="No accounts" /> : <DataTable caption="Staff accounts" columns={columns} rows={staff.data} />}
      <Dialog title={editing === 'new' ? 'Add account' : editing?.awaitingApproval ? 'Approve this person?' : 'Edit account'} open={editing !== null} onClose={close}>
        <StaffForm account={editing && editing !== 'new' ? editing : null} onDone={(saved) => { const isNew = editing === 'new'; close(); say('Account saved'); staff.reload(); if (isNew && saved.active) void makeLink(saved); }} />
      </Dialog>
      <Dialog title="Password link" open={link !== null} onClose={closeLink}>
        {link && <>
          <p>Send this link to {link.name} privately. It works once, for 48 hours, and lets them choose their own password. Older links stop working.</p>
          <TextField label="Link" readOnly value={link.url} onChange={() => {}} onFocus={(e) => e.currentTarget.select()} />
          <div className={ui.dialogActions}><Button tone="primary" onClick={() => navigator.clipboard.writeText(link.url).then(() => say('Link copied'), fail)}>Copy link</Button></div>
        </>}
      </Dialog>
    </>
  );
}

function StaffForm({ account, onDone }: { account: StaffAccount | null; onDone: (saved: StaffAccount) => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ name: account?.name ?? '', email: account?.email ?? '', role: (account?.role ?? 'CONCIERGE') as string, active: account?.awaitingApproval || (account?.active ?? true) },
    (v) => ({ name: !v.name.trim() && 'Enter the full name.', email: !/^\S+@\S+\.\S+$/.test(v.email.trim()) && 'Enter a work email address.' }),
    async (v) => onDone(await api.saveStaff({ name: v.name.trim(), email: v.email.trim(), role: v.role as Role, active: v.active }, account?.id)));
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      {account?.awaitingApproval && <p>They proved this email is theirs. Approve only people you know, and choose what they may do.</p>}
      <TextField label="Full name" value={values.name} onChange={set('name')} error={errors.name} maxLength={100} />
      <TextField label="Work email" type="email" value={values.email} onChange={set('email')} error={errors.email} />
      <SelectField label="Role" value={values.role} onChange={set('role')} error={errors.role} options={Object.entries(roleNames).map(([value, label]) => ({ value, label }))} />
      <CheckField label="Can sign in" checked={values.active} onChange={set('active')} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>{account?.awaitingApproval ? 'Approve' : 'Save account'}</Button></div>
    </form>
  );
}
