import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Dashboard, { DashboardHome } from './pages/Dashboard';
import Leads from './pages/Leads';
import Scoring from './pages/Scoring';
import Settings from './pages/Settings';
import WidgetPreview from './pages/WidgetPreview';
import Login from './pages/Login';
import Signup from './pages/Signup';
import './App.css';

function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-card"><p>Loading…</p></div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Navigate to="/login" replace />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/dashboard" element={<Dashboard />}>
            <Route index element={<DashboardHome />} />
            <Route path="leads" element={<Leads />} />
            <Route path="scoring" element={<Scoring />} />
            <Route path="settings" element={<Settings />} />
            <Route path="widget-preview" element={<WidgetPreview />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
