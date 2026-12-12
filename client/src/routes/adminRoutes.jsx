import { Navigate, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage.jsx';
import AdminCoursesPage from '../pages/admin/AdminCoursesPage.jsx';
import AdminChallansPage from '../pages/admin/AdminChallansPage.jsx';
import AdminReportsPage from '../pages/admin/AdminReportsPage.jsx';
import AdminExamsPage from '../pages/admin/AdminExamsPage.jsx';
import AdminResultsPage from '../pages/admin/AdminResultsPage.jsx';
import AdminStudentsPage from '../pages/admin/AdminStudentsPage.jsx';

export const adminRoutes = (
  <>
    <Route
      path="/admin/dashboard"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/courses"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminCoursesPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/challans"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminChallansPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/reports"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminReportsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/exams"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminExamsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/results"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminResultsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/students"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminStudentsPage />
        </ProtectedRoute>
      }
    />
    <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
  </>
);
