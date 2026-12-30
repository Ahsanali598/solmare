import { useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '../../api';
import type { Contact, ContactKind } from '../../api/types';
import { NoAccess } from '../../app/NoAccess';
import { useToast } from '../../components/Toast';
import { Button, ButtonLink, LoadError, Loading, PageHead, SelectField, TextArea, TextField, ui } from '../../components/ui';
import { useForm } from '../../components/useForm';
import { useLoad } from '../../components/useLoad';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';

export function ContactFormPage() {
  const { id } = useParams();
  const user = useUser();
  const loaded = useLoad(useCallback(async () => ({ contact: id ? await api.getContact(id) : null }), [id]));
  if (!id && !can(user, 'contacts.edit')) return <NoAccess />;
  if (loaded.failed) return <LoadError wholePage what="the contact form" onRetry={loaded.reload} />;
  if (!loaded.data) return <Loading what="the contact form" />;
  return <ContactForm contact={loaded.data.contact} full={can(user, 'contacts.edit')} />;
}

/** Concierge staff get a shorter form: preferences and notes only. */
function ContactForm({ contact, full }: { contact: Contact | null; full: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { say } = useToast();
  const kind = contact?.kind ?? (params.get('kind') === 'OWNER' ? 'OWNER' : 'GUEST');
  const back = contact ? { to: `/contacts/${contact.id}`, label: contact.name } : kind === 'OWNER' ? { to: '/contacts/owners', label: 'All owners' } : { to: '/contacts/guests', label: 'All guests' };
  const { values, errors, busy, set, submit, form } = useForm({
    name: contact?.name ?? '', kind: kind as string, email: contact?.email ?? '', phone: contact?.phone ?? '', country: contact?.country ?? '',
    preferences: contact?.preferences.join(', ') ?? '', notes: contact?.notes ?? '', idDocument: contact?.idDocument ?? '', homeAddress: contact?.homeAddress ?? '',
  }, (v) => ({
    name: !v.name.trim() && 'Enter the full name.',
    email: !/^\S+@\S+\.\S+$/.test(v.email.trim()) && 'Enter an email address, such as name@guest.example.',
    phone: !/^\+?[\d ()-]{6,20}$/.test(v.phone.trim()) && 'Enter a phone number with its country code.',
    country: !v.country.trim() && 'Enter the country.',
  }), async (v) => {
    const saved = await api.saveContact({
      ...v, kind: v.kind as ContactKind, name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), country: v.country.trim(), notes: v.notes.trim(),
      preferences: [...new Set(v.preferences.split(',').map((p) => p.trim()).filter(Boolean))],
      idDocument: full ? v.idDocument.trim() : null, homeAddress: full ? v.homeAddress.trim() : null,
    }, contact?.id);
    say(contact ? 'Contact saved' : 'Contact added');
    navigate(`/contacts/${saved.id}`);
  });
  return (
    <>
      <PageHead title={contact ? `Edit ${contact.name}` : kind === 'OWNER' ? 'Add owner' : 'Add guest'} back={back} />
      <form ref={form} className={ui.form} onSubmit={submit} noValidate>
        {errors.form && <p className={ui.formError} role="alert" tabIndex={-1}>{errors.form}</p>}
        {full && (
          <>
            <fieldset className={ui.group}><legend>Details</legend>
              <div className={ui.pair}>
                <TextField label="Full name" value={values.name} onChange={set('name')} error={errors.name} maxLength={100} />
                <SelectField label="Type" value={values.kind} onChange={set('kind')} options={[{ value: 'GUEST', label: 'Guest' }, { value: 'OWNER', label: 'Owner' }, { value: 'BOTH', label: 'Guest and owner' }]} />
                <TextField label="Email" type="email" value={values.email} onChange={set('email')} error={errors.email} />
                <TextField label="Phone" type="tel" value={values.phone} onChange={set('phone')} error={errors.phone} />
                <TextField label="Country" value={values.country} onChange={set('country')} error={errors.country} />
              </div>
            </fieldset>
            <fieldset className={ui.group}><legend>Private details</legend>
              <p className={ui.muted}>Only Admin and Operations see these.</p>
              <div className={ui.pair}>
                <TextField label="ID document number" autoComplete="off" value={values.idDocument} onChange={set('idDocument')} maxLength={40} />
                <TextField label="Home address" autoComplete="off" value={values.homeAddress} onChange={set('homeAddress')} maxLength={200} />
              </div>
            </fieldset>
          </>
        )}
        <fieldset className={ui.group}><legend>Preferences and notes</legend>
          <TextField label="Preferences" value={values.preferences} onChange={set('preferences')} hint="Separate them with commas, such as Vegetarian, Quiet room." />
          <TextArea label="Notes" value={values.notes} onChange={set('notes')} maxLength={1000} />
        </fieldset>
        <div className={ui.actions}><Button tone="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}</Button><ButtonLink to={back.to}>Discard</ButtonLink></div>
      </form>
    </>
  );
}
