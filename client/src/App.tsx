import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { ScheduleStudioPage } from '@/pages/ScheduleStudioPage';
import { AttendancePage } from '@/pages/AttendancePage';
import { TeachersPage } from '@/pages/TeachersPage';
import { AcademicsPage } from '@/pages/AcademicsPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { MySchedulePage } from '@/pages/MySchedulePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { StudentDashboardPage } from '@/pages/StudentDashboardPage';
import type { UserRole } from '@/types/domain';

function defaultHomeForRole(role: UserRole): string {
  if (role === 'admin') return '/overview';
  if (role === 'student') return '/student-dashboard';
  return '/my-schedule';
}

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ground text-sm text-ink-muted">
        Loading workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to={defaultHomeForRole(user.role)} replace />;
  return <>{children}</>;
};

const RequireStaff: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'student') return <Navigate to="/student-dashboard" replace />;
  return <>{children}</>;
};

const RequireStudent: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'student') return <Navigate to={defaultHomeForRole(user.role)} replace />;
  return <>{children}</>;
};

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={defaultHomeForRole(user.role)} replace />;
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<HomeRedirect />} />
          <Route
            path="overview"
            element={
              <RequireAdmin>
                <OverviewPage />
              </RequireAdmin>
            }
          />
          <Route
            path="schedule"
            element={
              <RequireAdmin>
                <ScheduleStudioPage />
              </RequireAdmin>
            }
          />
          <Route
            path="attendance"
            element={
              <RequireStaff>
                <AttendancePage />
              </RequireStaff>
            }
          />
          <Route
            path="my-schedule"
            element={
              <RequireStaff>
                <MySchedulePage />
              </RequireStaff>
            }
          />
          <Route
            path="teachers"
            element={
              <RequireAdmin>
                <TeachersPage />
              </RequireAdmin>
            }
          />
          <Route
            path="academics"
            element={
              <RequireAdmin>
                <AcademicsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="students"
            element={
              <RequireAdmin>
                <StudentsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="settings"
            element={
              <RequireAdmin>
                <SettingsPage />
              </RequireAdmin>
            }
          />

          {/* Dedicated Student Portal Routes */}
          <Route
            path="student-dashboard"
            element={
              <RequireStudent>
                <StudentDashboardPage section="overview" />
              </RequireStudent>
            }
          />
          <Route
            path="student-schedule"
            element={
              <RequireStudent>
                <StudentDashboardPage section="routine" />
              </RequireStudent>
            }
          />
          <Route
            path="student-attendance"
            element={
              <RequireStudent>
                <StudentDashboardPage section="attendance" />
              </RequireStudent>
            }
          />

          {/* Unified Profile across Admin, Teacher, and Student */}
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
      <Toaster
        position="bottom-right"
        richColors
        toastOptions={{
          style: {
            fontFamily: '"DM Sans", system-ui, sans-serif',
            borderRadius: '10px',
          },
        }}
      />
    </AuthProvider>
  </BrowserRouter>
);
