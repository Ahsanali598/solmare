import { Navigate, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from '../features/auth/AuthContext';
import { SignInPage } from '../features/auth/SignInPage';
import { CreditsPage } from '../features/credits/CreditsPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { AppShell } from './AppShell';
import { UpcomingPage } from './UpcomingPage';

function SignedInArea() {
  const { user } = useAuth();
  return user ? <AppShell user={user} /> : <Navigate to="/sign-in" replace />;
}

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route element={<SignedInArea />}>
          <Route index element={<DashboardPage />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="*" element={<UpcomingPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
