import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../api';
import type { Contact, Villa } from '../../api/types';
import { useToast } from '../../components/Toast';
import { Button, ButtonLink, LoadError, Loading, PageHead, SelectField, TextArea, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { inputEuros, parseEuros } from '../../lib/money';

export function VillaFormPage() {
  const { id } = useParams();
  const loaded = useLoad(useCallback(async () => {
    const [owners, villa] = await Promise.all([api.getContacts('OWNER'), id ? api.getVilla(id) : null]);
    return { owners, villa };
  }, [id]));
  if (loaded.failed) return <LoadError wholePage what="the villa form" onRetry={loaded.reload} />;
  if (!loaded.data) return <Loading what="the villa form" />;
  return <VillaForm {...loaded.data} />;
}

const whole = (text: string, max: number) => /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= max;
const within = (text: string, limit: number) => text.trim() !== '' && Math.abs(Number(text)) <= limit;

function VillaForm({ owners, villa }: { owners: Contact[]; villa: Villa | null }) {
  const navigate = useNavigate();
  const { say } = useToast();
  const back = villa ? { to: `/villas/${villa.id}`, label: villa.name } : { to: '/villas', label: 'All villas' };
  const { values, errors, busy, set, submit, form } = useForm({
    name: villa?.name ?? '', place: villa?.place ?? '', address: villa?.address ?? '', description: villa?.description ?? '',
    latitude: String(villa?.latitude ?? ''), longitude: String(villa?.longitude ?? ''),
    bedrooms: String(villa?.bedrooms ?? ''), bathrooms: String(villa?.bathrooms ?? ''), maxGuests: String(villa?.maxGuests ?? ''),
    nightlyCents: villa ? inputEuros(villa.nightlyCents) : '', ownerId: villa?.ownerId ?? '', amenities: villa?.amenities.join(', ') ?? '',
  }, (v) => ({
    name: !v.name.trim() && 'Enter the villa’s name.',
    place: !v.place.trim() && 'Enter the region or island.',
    address: !v.address.trim() && 'Enter the address.',
    latitude: !within(v.latitude, 90) && 'Enter a number from -90 to 90.',
    longitude: !within(v.longitude, 180) && 'Enter a number from -180 to 180.',
    bedrooms: !whole(v.bedrooms, 30) && 'Enter 1 to 30.',
    bathrooms: !whole(v.bathrooms, 30) && 'Enter 1 to 30.',
    maxGuests: !whole(v.maxGuests, 40) && 'Enter 1 to 40.',
    nightlyCents: !parseEuros(v.nightlyCents) && 'Enter an amount such as 980 or 980.50.',
    ownerId: !v.ownerId && 'Choose the owner.',
  }), async (v) => {
    const saved = await api.saveVilla({
      name: v.name.trim(), place: v.place.trim(), address: v.address.trim(), description: v.description.trim(),
      latitude: Number(v.latitude), longitude: Number(v.longitude), bedrooms: Number(v.bedrooms), bathrooms: Number(v.bathrooms),
      maxGuests: Number(v.maxGuests), nightlyCents: parseEuros(v.nightlyCents)!, ownerId: v.ownerId,
      amenities: [...new Set(v.amenities.split(',').map((a) => a.trim()).filter(Boolean))],
    }, villa?.id);
    say(villa ? 'Villa saved' : 'Villa added');
    navigate(`/villas/${saved.id}`);
  });
  return (
    <>
      <PageHead title={villa ? 'Edit villa' : 'Add villa'} back={back} />
      <form ref={form} className={ui.form} onSubmit={submit} noValidate>
        {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
        <fieldset className={ui.group}><legend>About the villa</legend>
          <div className={ui.pair}>
            <TextField label="Name" value={values.name} onChange={set('name')} error={errors.name} maxLength={80} />
            <TextField label="Region or island" value={values.place} onChange={set('place')} error={errors.place} maxLength={80} />
          </div>
          <TextArea label="Description" value={values.description} onChange={set('description')} maxLength={1000} />
          <TextField label="Amenities" value={values.amenities} onChange={set('amenities')} hint="Separate them with commas, such as Pool, Sea view, Parking." />
        </fieldset>
        <fieldset className={ui.group}><legend>Size and price</legend>
          <div className={ui.pair}>
            <TextField label="Bedrooms" type="number" min={1} value={values.bedrooms} onChange={set('bedrooms')} error={errors.bedrooms} />
            <TextField label="Bathrooms" type="number" min={1} value={values.bathrooms} onChange={set('bathrooms')} error={errors.bathrooms} />
            <TextField label="Most guests" type="number" min={1} value={values.maxGuests} onChange={set('maxGuests')} error={errors.maxGuests} />
            <TextField label="Nightly rate in euros" inputMode="decimal" value={values.nightlyCents} onChange={set('nightlyCents')} error={errors.nightlyCents} />
          </div>
          <SelectField label="Owner" value={values.ownerId} onChange={set('ownerId')} error={errors.ownerId} options={[{ value: '', label: 'Choose the owner' }, ...owners.map((o) => ({ value: o.id, label: o.name }))]} />
        </fieldset>
        <fieldset className={ui.group}><legend>Location</legend>
          <TextField label="Address" value={values.address} onChange={set('address')} error={errors.address} maxLength={200} />
          <div className={ui.pair}>
            <TextField label="Latitude" inputMode="decimal" value={values.latitude} onChange={set('latitude')} error={errors.latitude} />
            <TextField label="Longitude" inputMode="decimal" value={values.longitude} onChange={set('longitude')} error={errors.longitude} />
          </div>
        </fieldset>
        <div className={ui.actions}><Button tone="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : villa ? 'Save changes' : 'Add villa'}</Button><ButtonLink to={back.to}>Discard</ButtonLink></div>
      </form>
    </>
  );
}
