import { useCallback, useState } from 'react';
import { api } from '../../api';
import type { FeeKind, FeeRule } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Badge, Button, CheckField, DataTable, Dialog, Empty, LoadError, Loading, PageHead, SelectField, TextField, ui, type Column } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { euros, inputEuros, parseEuros } from '../../lib/money';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';

const kinds: Record<FeeKind, string> = { PERCENT: 'Percentage of the rental', PER_STAY: 'Once per stay', PER_NIGHT: 'Per night', PER_GUEST_NIGHT: 'Per guest, per night' };

export function FeesPage() {
  const user = useUser();
  const { say } = useToast();
  const rules = useLoad(useCallback(() => api.getFeeRules(), []));
  const [editing, setEditing] = useState<FeeRule | 'new' | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const editable = can(user, 'fees.edit');
  const columns: Column<FeeRule>[] = [
    { label: 'Name', cell: (r) => <strong>{r.name}</strong> },
    { label: 'Charged', cell: (r) => kinds[r.kind] },
    { label: 'Amount', right: true, cell: (r) => r.kind === 'PERCENT' ? `${r.amount / 100}%` : euros(r.amount) },
    { label: 'State', cell: (r) => r.active ? <Badge tone="good">Active</Badge> : <Badge>Off</Badge> },
    ...(editable ? [{ label: 'Actions', cell: (r: FeeRule) => <Button tone="quiet" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>Edit</Button> }] : []),
  ];
  return (
    <>
      <PageHead title="Taxes and fees" lead="Active rules are added to every new trip. Saved trips keep the price they were given.">{editable && <Button tone="primary" onClick={() => setEditing('new')}>Add rule</Button>}</PageHead>
      {rules.failed ? <LoadError what="the fee rules" onRetry={rules.reload} /> : !rules.data ? <Loading what="fee rules" />
        : rules.data.length === 0 ? <Empty title="No rules yet"><p>Trips are charged only the villa rental until a rule is added.</p></Empty>
        : <DataTable caption="Taxes and fees" columns={columns} rows={rules.data} />}
      <Dialog title={editing === 'new' ? 'Add rule' : 'Edit rule'} open={editing !== null} onClose={close}>
        <FeeForm rule={editing && editing !== 'new' ? editing : null} onDone={() => { close(); say('Rule saved'); rules.reload(); }} />
      </Dialog>
    </>
  );
}

function FeeForm({ rule, onDone }: { rule: FeeRule | null; onDone: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({ name: rule?.name ?? '', kind: (rule?.kind ?? 'PERCENT') as string, amount: rule ? inputEuros(rule.amount) : '', active: rule?.active ?? true },
    (v) => {
      const amount = parseEuros(v.amount);
      return { name: !v.name.trim() && 'Enter a name guests will understand.', amount: (!amount && 'Enter a number such as 10 or 2.50.') || (v.kind === 'PERCENT' && amount! > 10_000 && 'A percentage can’t be more than 100.') };
    },
    async (v) => { await api.saveFeeRule({ name: v.name.trim(), kind: v.kind as FeeKind, amount: parseEuros(v.amount)!, active: v.active }, rule?.id); onDone(); });
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Name" value={values.name} onChange={set('name')} error={errors.name} maxLength={60} />
      <SelectField label="Charged" value={values.kind} onChange={set('kind')} options={Object.entries(kinds).map(([value, label]) => ({ value, label }))} />
      <TextField label={values.kind === 'PERCENT' ? 'Percentage' : 'Amount in euros'} inputMode="decimal" value={values.amount} onChange={set('amount')} error={errors.amount} />
      <CheckField label="Active" checked={values.active} onChange={set('active')} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>Save rule</Button></div>
    </form>
  );
}
