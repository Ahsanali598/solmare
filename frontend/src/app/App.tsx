import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import type { FlagKey } from '../api/types';
import { ToastProvider } from '../components/Toast';
import { ButtonLink, Empty, Loading } from '../components/ui';
import { FlagsProvider, useFlags } from '../features/admin/FlagsContext';
import { AuthProvider, useAuth, useUser } from '../features/auth/AuthContext';
import { can, type Action } from '../features/auth/permissions';
import { SetPasswordPage } from '../features/auth/SetPasswordPage';
import { SignInPage } from '../features/auth/SignInPage';
import { SignUpPage } from '../features/auth/SignUpPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { AppShell } from './AppShell';
import { ErrorBoundary } from './ErrorBoundary';
import { NoAccess } from './NoAccess';
import { NotFound } from './NotFound';

// Pages other than the dashboard download when first opened.
const TasksPage = lazy(() => import('../features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })));
const TripsPage = lazy(() => import('../features/trips/TripsPage').then((m) => ({ default: m.TripsPage })));
const TripPage = lazy(() => import('../features/trips/TripPage').then((m) => ({ default: m.TripPage })));
const TripFormPage = lazy(() => import('../features/trips/TripFormPage').then((m) => ({ default: m.TripFormPage })));
const CalendarPage = lazy(() => import('../features/trips/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const VillasPage = lazy(() => import('../features/villas/VillasPage').then((m) => ({ default: m.VillasPage })));
const VillaPage = lazy(() => import('../features/villas/VillaPage').then((m) => ({ default: m.VillaPage })));
const VillaFormPage = lazy(() => import('../features/villas/VillaFormPage').then((m) => ({ default: m.VillaFormPage })));
const VillaMapPage = lazy(() => import('../features/villas/VillaMapPage').then((m) => ({ default: m.VillaMapPage })));
const AvailabilityPage = lazy(() => import('../features/villas/AvailabilityPage').then((m) => ({ default: m.AvailabilityPage })));
const ContactsPage = lazy(() => import('../features/contacts/ContactsPage').then((m) => ({ default: m.ContactsPage })));
const ContactPage = lazy(() => import('../features/contacts/ContactPage').then((m) => ({ default: m.ContactPage })));
const ContactFormPage = lazy(() => import('../features/contacts/ContactFormPage').then((m) => ({ default: m.ContactFormPage })));
const TransfersPage = lazy(() => import('../features/transport/TransfersPage').then((m) => ({ default: m.TransfersPage })));
const VehiclesPage = lazy(() => import('../features/transport/VehiclesPage').then((m) => ({ default: m.VehiclesPage })));
const FeesPage = lazy(() => import('../features/finance/FeesPage').then((m) => ({ default: m.FeesPage })));
const PaymentsPage = lazy(() => import('../features/finance/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const StaffPage = lazy(() => import('../features/admin/StaffPage').then((m) => ({ default: m.StaffPage })));
const FlagsPage = lazy(() => import('../features/admin/FlagsPage').then((m) => ({ default: m.FlagsPage })));
const CrmPage = lazy(() => import('../features/admin/CrmPage').then((m) => ({ default: m.CrmPage })));
const AuditPage = lazy(() => import('../features/admin/AuditPage').then((m) => ({ default: m.AuditPage })));
const ProfilePage = lazy(() => import('../features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const CreditsPage = lazy(() => import('../features/credits/CreditsPage').then((m) => ({ default: m.CreditsPage })));

function SignedInArea() {
  const { pathname, search } = useLocation();
  const { user, left } = useAuth();
  if (!user) return <Navigate to="/sign-in" replace state={left ? null : { from: pathname + search }} />;
  return <ToastProvider><FlagsProvider><AppShell user={user}><ErrorBoundary key={pathname}><Suspense fallback={<Loading what="the page" />}><Outlet /></Suspense></ErrorBoundary></AppShell></FlagsProvider></ToastProvider>;
}

/** Keeps a page behind a role, a feature flag, or both. */
function Gate({ action, flag, children }: { action?: Action; flag?: FlagKey; children: ReactNode }) {
  const user = useUser();
  const { isOn } = useFlags();
  if (action && !can(user, action)) return <NoAccess />;
  if (flag && !isOn(flag)) return <Empty wholePage title="This feature is turned off"><p>An admin can turn it on again under Feature flags.</p><ButtonLink to="/" tone="primary">Back to dashboard</ButtonLink></Empty>;
  return children;
}

export function App() {
  return (
    <ErrorBoundary><AuthProvider>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        <Route element={<SignedInArea />}>
          <Route index element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="trips" element={<TripsPage />} />
          <Route path="trips/calendar" element={<Gate flag="trip-calendar"><CalendarPage /></Gate>} />
          <Route path="trips/new" element={<Gate action="trips.create"><TripFormPage key="new" /></Gate>} />
          <Route path="trips/:id" element={<TripPage />} />
          <Route path="trips/:id/edit" element={<TripFormPage key="edit" />} />
          <Route path="villas" element={<VillasPage />} />
          <Route path="villas/availability" element={<AvailabilityPage />} />
          <Route path="villas/map" element={<Gate flag="villa-map"><VillaMapPage /></Gate>} />
          <Route path="villas/new" element={<Gate action="villas.edit"><VillaFormPage key="new" /></Gate>} />
          <Route path="villas/:id" element={<VillaPage />} />
          <Route path="villas/:id/edit" element={<Gate action="villas.edit"><VillaFormPage key="edit" /></Gate>} />
          <Route path="contacts/guests" element={<ContactsPage key="guests" kind="GUEST" />} />
          <Route path="contacts/owners" element={<ContactsPage key="owners" kind="OWNER" />} />
          <Route path="contacts/new" element={<Gate action="contacts.edit"><ContactFormPage key="new" /></Gate>} />
          <Route path="contacts/:id" element={<ContactPage />} />
          <Route path="contacts/:id/edit" element={<ContactFormPage key="edit" />} />
          <Route path="transfers" element={<Gate flag="transfers"><TransfersPage /></Gate>} />
          <Route path="vehicles" element={<Gate flag="transfers"><VehiclesPage /></Gate>} />
          <Route path="payments" element={<Gate action="payments.list" flag="payments"><PaymentsPage /></Gate>} />
          <Route path="fees" element={<Gate action="fees.view"><FeesPage /></Gate>} />
          <Route path="admin/users" element={<Gate action="admin"><StaffPage /></Gate>} />
          <Route path="admin/flags" element={<Gate action="admin"><FlagsPage /></Gate>} />
          <Route path="admin/crm" element={<Gate action="admin" flag="crm-sync"><CrmPage /></Gate>} />
          <Route path="admin/audit" element={<Gate action="admin"><AuditPage /></Gate>} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AuthProvider></ErrorBoundary>
  );
}
