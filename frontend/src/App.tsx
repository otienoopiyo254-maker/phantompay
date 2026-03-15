import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterBusinessPage from './pages/RegisterBusinessPage';
import LandingPage from './pages/LandingPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import BusinessDashboard from './pages/business/BusinessDashboard';
import UserDashboard from './pages/app/UserDashboard';

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}

function DashboardRouter() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  switch (user.role) {
    case 'super_admin':
      return <Navigate to="/admin" replace />;
    case 'tenant_admin':
      return <Navigate to="/business" replace />;
    default:
      return <Navigate to="/app" replace />;
  }
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterBusinessPage />} />
      <Route path="/dashboard" element={<DashboardRouter />} />
      <Route path="/admin/*" element={
        <ProtectedRoute allowedRoles={['super_admin']}>
          <AdminDashboard />
        </ProtectedRoute>
      } />
      <Route path="/business/*" element={
        <ProtectedRoute allowedRoles={['tenant_admin', 'super_admin']}>
          <BusinessDashboard />
        </ProtectedRoute>
      } />
      <Route path="/app/*" element={
        <ProtectedRoute allowedRoles={['user', 'tenant_admin', 'super_admin']}>
          <UserDashboard />
        </ProtectedRoute>
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
