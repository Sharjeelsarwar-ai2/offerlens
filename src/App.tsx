import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AppShell from './ui/AppShell';
import { AgentActivityProvider } from './ui/AgentActivityContext';
import { useAuth } from './auth/AuthProvider';
import Analyse from './pages/Analyse';
import Compare from './pages/Compare';
import Dashboard from './pages/Dashboard';
import History from './pages/History';
import HistoryDetail from './pages/HistoryDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';

/** Step 11: /dashboard, /history and /history/:id check the session first. */
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <p className="flex items-center justify-center gap-2 py-16 text-muted">
        <Loader2 size={17} className="animate-spin" aria-hidden="true" />
        Checking your session…
      </p>
    );
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname, note: 'Sign in to see your dashboard' }} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AgentActivityProvider>
      <AppShell>
        <Routes>
        <Route path="/" element={<Analyse />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history/:id"
          element={
            <ProtectedRoute>
              <HistoryDetail />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
        </Routes>
      </AppShell>
    </AgentActivityProvider>
  );
}
