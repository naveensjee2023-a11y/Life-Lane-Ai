import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { useAuth } from './context/AuthContext';
import { roleHome } from './lib/api';
import type { Role } from './types';
import { Login } from './pages/Login';
import { AmbulanceDashboard } from './pages/AmbulanceDashboard';
import { TrafficDashboard } from './pages/TrafficDashboard';
import { HospitalDashboard } from './pages/HospitalDashboard';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { NurseDashboard } from './pages/NurseDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { NotificationsPage } from './pages/NotificationsPage';
import { HistoryPage } from './pages/HistoryPage';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f4f7fb]">
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 animate-pulse-ring place-items-center rounded-2xl bg-ink text-teal-300">
          <Activity size={26} />
        </div>
        <p className="mt-4 text-sm font-bold text-ink">Connecting to LifeLane AI...</p>
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth();
  if (checking) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, checking } = useAuth();
  if (checking) return <Splash />;
  return <Navigate to={user ? roleHome(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="dashboard" element={<HomeRedirect />} />
        <Route
          path="ambulance"
          element={
            <RoleGate roles={['driver']}>
              <AmbulanceDashboard />
            </RoleGate>
          }
        />
        <Route
          path="traffic"
          element={
            <RoleGate roles={['traffic']}>
              <TrafficDashboard />
            </RoleGate>
          }
        />
        <Route
          path="hospital"
          element={
            <RoleGate roles={['hospital_admin']}>
              <HospitalDashboard />
            </RoleGate>
          }
        />
        <Route
          path="doctor"
          element={
            <RoleGate roles={['doctor']}>
              <DoctorDashboard />
            </RoleGate>
          }
        />
        <Route
          path="nurse"
          element={
            <RoleGate roles={['nurse']}>
              <NurseDashboard />
            </RoleGate>
          }
        />
        <Route
          path="admin"
          element={
            <RoleGate roles={['admin']}>
              <AdminDashboard />
            </RoleGate>
          }
        />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="history" element={<HistoryPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

