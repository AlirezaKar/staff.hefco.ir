import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '../features/auth/hooks/useAuth'
import { I18nProvider } from '../lib/i18n'
import { ToastProvider } from '../components/Toast'
import AppShell from './AppShell'
import LoginPage from '../pages/LoginPage'
import SignupPage from '../pages/SignupPage'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import DashboardPage from '../pages/DashboardPage'
import TasksPage from '../pages/TasksPage'
import PeoplePage from '../pages/PeoplePage'
import MessagesPage from '../pages/MessagesPage'
import MeetingsPage from '../pages/MeetingsPage'
import ReportsPage from '../pages/ReportsPage'
import SettingsPage from '../pages/SettingsPage'
import ProfilePage from '../pages/ProfilePage'
import SearchPage from '../pages/SearchPage'
import MeetingRoomPage from '../pages/MeetingRoomPage'
import ContactsPage from '../pages/ContactsPage'
import PoliciesPage from '../pages/PoliciesPage'
import AboutPage from '../pages/AboutPage'
import HRPasswordResetRequestPage from '../pages/HRPasswordResetRequestPage'
import HRPasswordResetFormPage from '../pages/HRPasswordResetFormPage'

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100vh' }}>
        <div className="skeleton" style={{ width: 220, height: 14 }} />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return children
}

function HRProtected({ children }: { children: JSX.Element }) {
  const { user } = useAuth()
  if (!user || !(user.position === 'hr' || user.position === 'ceo' || user.is_superuser)) {
    return <Navigate to="/" replace />
  }
  return children
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                element={
                  <Protected>
                    <AppShell />
                  </Protected>
                }
              >
                <Route path="/" element={<DashboardPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/tasks/:taskId" element={<TasksPage />} />
                <Route path="/people" element={<PeoplePage />} />
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/policies" element={<PoliciesPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/meetings" element={<MeetingsPage />} />
                <Route path="/meetings/:meetingId/room" element={<MeetingRoomPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/hr/password-reset-requests/:requestId" element={<HRProtected><HRPasswordResetRequestPage /></HRProtected>} />
                <Route path="/hr/password-reset-requests/:requestId/reset" element={<HRProtected><HRPasswordResetFormPage /></HRProtected>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  )
}
