import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import type { Contact } from '../../api/types';
import { Button, ButtonLink, DataTable, Empty, LoadError, Loading, PageHead, TextField, ui, type Column } from '../../components/ui';
import { useLoad } from '../../components/useLoad';
import { useUser } from '../auth/AuthContext';
import { can } from '../auth/permissions';

const base: Column<Contact>[] = [
  { label: 'Name', cell: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link> },
  { label: 'Email', cell: (c) => c.email },
  { label: 'Phone', cell: (c) => c.phone },
  { label: 'Country', cell: (c) => c.country },
];
const preferences: Column<Contact> = { label: 'Preferences', cell: (c) => c.preferences.join(', ') || <span className={ui.muted}>None noted</span> };

export function ContactsPage({ kind }: { kind: 'GUEST' | 'OWNER' }) {
  const user = useUser();
  const [search, setSearch] = useState('');
  const contacts = useLoad(useCallback(() => api.getContacts(kind, search), [kind, search]));
  const what = kind === 'GUEST' ? 'guests' : 'owners';
  return (
    <>
      <PageHead title={kind === 'GUEST' ? 'Guests' : 'Owners'} lead={kind === 'GUEST' ? 'The people who stay with us, and how they like things done.' : 'The people whose villas we look after.'}>
        {can(user, 'contacts.edit') && <ButtonLink tone="primary" to={`/contacts/new?kind=${kind}`}>Add {kind === 'GUEST' ? 'guest' : 'owner'}</ButtonLink>}
      </PageHead>
      <div className={ui.filters}><TextField label="Search" type="search" className={ui.search} placeholder="Name, country or email" value={search} onChange={setSearch} /></div>
      {contacts.failed ? <LoadError what={`the ${what}`} onRetry={contacts.reload} /> : !contacts.data ? <Loading what={what} />
        : contacts.data.length === 0 ? <Empty title={`No ${what} found`}><p>Check the spelling, or search by country.</p>{search && <Button onClick={() => setSearch('')}>Clear search</Button>}</Empty>
        : <DataTable caption={kind === 'GUEST' ? 'Guests' : 'Owners'} columns={kind === 'GUEST' ? [...base, preferences] : base} rows={contacts.data} />}
    </>
  );
}
