import { roleNames } from '../../app/navigation';
import { Button, PageHead, ui } from '../../components/ui';
import { useAuth, useUser } from '../auth/AuthContext';

const access = {
  ADMIN: 'You can use every part of the app, including staff accounts, feature flags and the audit log.',
  OPERATIONS: 'You can manage trips, villas, contacts, vehicles and test payments, and view the fee rules.',
  CONCIERGE: 'You can view all trips, edit the ones assigned to you, book their transfers and update guest preferences.',
};
export function ProfilePage() {
  const user = useUser();
  const { signOut } = useAuth();
  return (
    <>
      <PageHead title="Your profile" />
      <section className={ui.panel} style={{ maxWidth: 640, display: 'grid', gap: '1.5rem' }}>
        <dl className={ui.facts}><div><dt>Name</dt><dd>{user.name}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Role</dt><dd>{roleNames[user.role]}</dd></div></dl>
        <p>{access[user.role]}</p>
        <div><Button onClick={signOut}>Sign out</Button></div>
      </section>
    </>
  );
}
