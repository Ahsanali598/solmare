import { useCallback, useState } from 'react';
import { api } from '../../api';
import type { Vehicle } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Badge, Button, CheckField, DataTable, Dialog, Empty, LoadError, Loading, PageHead, SelectField, TextField, ui, type Column } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';

export function VehiclesPage() {
  const user = useUser();
  const { say } = useToast();
  const vehicles = useLoad(useCallback(() => api.getVehicles(), []));
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const editable = can(user, 'vehicles.edit');
  const columns: Column<Vehicle>[] = [
    { label: 'Vehicle', cell: (v) => <><strong>{v.name}</strong><small>{v.type}</small></> },
    { label: 'Plate', cell: (v) => v.plate },
    { label: 'Seats', cell: (v) => v.seats },
    { label: 'State', cell: (v) => v.inService ? <Badge tone="good">In service</Badge> : <Badge tone="warm">Off the road</Badge> },
    ...(editable ? [{ label: 'Actions', cell: (v: Vehicle) => <Button tone="quiet" onClick={() => setEditing(v)} aria-label={`Edit ${v.name}`}>Edit</Button> }] : []),
  ];
  return (
    <>
      <PageHead title="Vehicles" lead="Cars, boats and buggies available for transfers.">{editable && <Button tone="primary" onClick={() => setEditing('new')}>Add vehicle</Button>}</PageHead>
      {vehicles.failed ? <LoadError what="the vehicles" onRetry={vehicles.reload} /> : !vehicles.data ? <Loading what="vehicles" />
        : vehicles.data.length === 0 ? <Empty title="No vehicles yet"><p>Vehicles you add can be booked for transfers.</p></Empty>
        : <DataTable caption="Vehicles" columns={columns} rows={vehicles.data} />}
      <Dialog title={editing === 'new' ? 'Add vehicle' : 'Edit vehicle'} open={editing !== null} onClose={close}>
        <VehicleForm vehicle={editing && editing !== 'new' ? editing : null} onDone={() => { close(); say('Vehicle saved'); vehicles.reload(); }} />
      </Dialog>
    </>
  );
}

function VehicleForm({ vehicle, onDone }: { vehicle: Vehicle | null; onDone: () => void }) {
  const { values, errors, busy, set, submit, form } = useForm({
    name: vehicle?.name ?? '', type: vehicle?.type ?? 'Car', plate: vehicle?.plate ?? '', seats: String(vehicle?.seats ?? 4), inService: vehicle?.inService ?? true,
  }, (v) => ({ name: !v.name.trim() && 'Enter a name the team will recognise.', plate: !v.plate.trim() && 'Enter the plate or boat number.', seats: !(/^\d+$/.test(v.seats) && Number(v.seats) >= 1 && Number(v.seats) <= 60) && 'Enter 1 to 60.' }),
  async (v) => { await api.saveVehicle({ ...v, name: v.name.trim(), plate: v.plate.trim(), seats: Number(v.seats) }, vehicle?.id); onDone(); });
  return (
    <form ref={form} onSubmit={submit} noValidate>
      {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
      <TextField label="Name" value={values.name} onChange={set('name')} error={errors.name} maxLength={60} />
      <div className={ui.pair}>
        <SelectField label="Type" value={values.type} onChange={set('type')} options={['Car', 'Minibus', 'Boat', 'Buggy'].map((t) => ({ value: t, label: t }))} />
        <TextField label="Seats" type="number" min={1} value={values.seats} onChange={set('seats')} error={errors.seats} />
      </div>
      <TextField label="Plate or boat number" value={values.plate} onChange={set('plate')} error={errors.plate} maxLength={20} />
      <CheckField label="In service" checked={values.inService} onChange={set('inService')} />
      <div className={ui.dialogActions}><Button tone="primary" type="submit" disabled={busy}>Save vehicle</Button></div>
    </form>
  );
}
