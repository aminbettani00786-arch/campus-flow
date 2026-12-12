import { Navigate, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import DashboardPage from '../pages/student/DashboardPage.jsx';
import CoursesPage from '../pages/student/CoursesPage.jsx';
import MyCoursesPage from '../pages/student/MyCoursesPage.jsx';
import MyDateSheetPage from '../pages/student/MyDateSheetPage.jsx';
import ExamsPage from '../pages/student/ExamsPage.jsx';
import TakeExamPage from '../pages/student/TakeExamPage.jsx';
import ResultsPage from '../pages/student/ResultsPage.jsx';
import FeesPage from '../pages/student/FeesPage.jsx';

export const studentRoutes = (
  <>
    <Route
      path="/student/dashboard"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <DashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/courses"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <CoursesPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/my-courses"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <MyCoursesPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/datesheet"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <MyDateSheetPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/exams"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <ExamsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/exams/:examId"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <TakeExamPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/results"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <ResultsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/student/fees"
      element={
        <ProtectedRoute allowedRoles={['student']}>
          <FeesPage />
        </ProtectedRoute>
      }
    />
    <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
    <Route path="/courses" element={<Navigate to="/student/courses" replace />} />
    <Route path="/my-courses" element={<Navigate to="/student/my-courses" replace />} />
    <Route path="/datesheet" element={<Navigate to="/student/datesheet" replace />} />
    <Route path="/exams" element={<Navigate to="/student/exams" replace />} />
    <Route path="/results" element={<Navigate to="/student/results" replace />} />
    <Route path="/fees" element={<Navigate to="/student/fees" replace />} />
  </>
);
