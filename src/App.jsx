import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider, useAuth } from './context/AuthContext'
import DemoBanner from './components/DemoBanner'
import AppLayout from './layouts/AppLayout'
import LoginPage from './pages/LoginPage'
import JoinClassPage from './pages/JoinClassPage'
import DashboardPage from './pages/DashboardPage'
import StudentsPage from './pages/StudentsPage'
import ConductSettingsPage from './pages/ConductSettingsPage'
import ConductRecordPage from './pages/ConductRecordPage'
import ConductReviewPage from './pages/ConductReviewPage'
import AnnouncementsPage from './pages/AnnouncementsPage'
import MyProgressPage from './pages/MyProgressPage'
import ClassSettingsPage from './pages/ClassSettingsPage'

function FullScreenSpinner() {
  return (
    <div className="min-h-[calc(100vh-40px)] bg-slate-50 flex items-center justify-center p-4">
      <div className="text-sm font-medium text-slate-600">
        Đang tải dữ liệu lớp học...
      </div>
    </div>
  )
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <FullScreenSpinner />
  if (!user) return <Navigate to="/login" replace />
  return children
}

function RequireClassMember({ children }) {
  const { user, memberships, loading } = useAuth()
  if (loading) return <FullScreenSpinner />
  if (!user) return <Navigate to="/login" replace />
  if (memberships.length === 0) return <Navigate to="/join" replace />
  return children
}

function RequireTeacher({ children }) {
  const { activeRole, loading } = useAuth()
  if (loading) return <FullScreenSpinner />
  if (activeRole !== 'homeroom_teacher') return <Navigate to="/dashboard" replace />
  return children
}

function RequireRoles({ allowedRoles, children }) {
  const { activeRole, loading } = useAuth()
  if (loading) return <FullScreenSpinner />
  if (!allowedRoles.includes(activeRole)) return <Navigate to="/dashboard" replace />
  return children
}

function AppRoutes() {
  const { demoVersion } = useAuth()

  return (
    <Routes key={demoVersion}>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/join"
        element={
          <RequireAuth>
            <JoinClassPage />
          </RequireAuth>
        }
      />

      <Route
        element={
          <RequireClassMember>
            <AppLayout />
          </RequireClassMember>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/students"
          element={
            <RequireRoles allowedRoles={['homeroom_teacher', 'class_officer', 'group_leader']}>
              <StudentsPage />
            </RequireRoles>
          }
        />
        <Route
          path="/conduct/settings"
          element={
            <RequireTeacher>
              <ConductSettingsPage />
            </RequireTeacher>
          }
        />
        <Route
          path="/conduct/record"
          element={
            <RequireRoles allowedRoles={['homeroom_teacher', 'class_officer', 'group_leader']}>
              <ConductRecordPage />
            </RequireRoles>
          }
        />
        <Route
          path="/conduct/review"
          element={
            <RequireTeacher>
              <ConductReviewPage />
            </RequireTeacher>
          }
        />
        <Route path="/announcements" element={<AnnouncementsPage />} />
        <Route
          path="/my-progress"
          element={
            <RequireRoles allowedRoles={['student', 'parent']}>
              <MyProgressPage />
            </RequireRoles>
          }
        />
        <Route
          path="/settings/class"
          element={
            <RequireTeacher>
              <ClassSettingsPage />
            </RequireTeacher>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-center" richColors offset={52} />
        <DemoBanner />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
