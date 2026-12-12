import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { CardSkeleton } from './components/Skeleton.jsx';
import MainLayout from './layout/MainLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import VerifyChallanPage from './pages/VerifyChallanPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import { studentRoutes } from './routes/studentRoutes.jsx';
import { adminRoutes } from './routes/adminRoutes.jsx';

function HomeRedirect() {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <CardSkeleton count={3} />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (user.role === 'student') {
    return <Navigate to="/student/dashboard" replace />;
  }
  return <Navigate to="/verify-challan" replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <MainLayout>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/verify-challan" element={<VerifyChallanPage />} />
              {studentRoutes}
              {adminRoutes}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </MainLayout>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
