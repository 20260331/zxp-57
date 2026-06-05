import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Equipment from './pages/Equipment';
import MyRequests from './pages/MyRequests';
import Approvals from './pages/Approvals';
import Records from './pages/Records';
import Track from './pages/Track';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;
  return token ? <>{children}</> : <Navigate to="/login" />;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { token, isAdmin, loading } = useAuth();
  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;
  if (!token) return <Navigate to="/login" />;
  if (!isAdmin) return <Navigate to="/" />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="equipment" element={<Equipment />} />
        <Route path="my-requests" element={<MyRequests />} />
        <Route path="approvals" element={<AdminRoute><Approvals /></AdminRoute>} />
        <Route path="records" element={<AdminRoute><Records /></AdminRoute>} />
        <Route path="track" element={<AdminRoute><Track /></AdminRoute>} />
      </Route>
    </Routes>
  );
}
