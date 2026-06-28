import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/shared/ProtectedRoute';
import Navbar from './components/shared/Navbar';

// Pages
import Home             from './pages/Home';
import Register         from './pages/Register';
import AdminLogin       from './pages/admin/Login';
import Dashboard        from './pages/admin/Dashboard';
import Tournaments      from './pages/admin/Tournaments';
import TournamentWizard from './pages/admin/TournamentWizard';
import Participants     from './pages/admin/Participants';
import Matches          from './pages/admin/Matches';
import AdminManagement  from './pages/admin/AdminManagement';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          {/* Public */}
          <Route path="/"         element={<Home />} />
          <Route path="/register" element={<Register />} />

          {/* Admin auth */}
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Admin protected */}
          <Route path="/admin/dashboard" element={
            <ProtectedRoute><Dashboard /></ProtectedRoute>
          } />
          <Route path="/admin/tournaments" element={
            <ProtectedRoute><Tournaments /></ProtectedRoute>
          } />
          <Route path="/admin/tournaments/:id" element={
            <ProtectedRoute><TournamentWizard /></ProtectedRoute>
          } />
          <Route path="/admin/participants" element={
            <ProtectedRoute><Participants /></ProtectedRoute>
          } />
          <Route path="/admin/matches" element={
            <ProtectedRoute><Matches /></ProtectedRoute>
          } />
          <Route path="/admin/admins" element={
            <ProtectedRoute superAdminOnly><AdminManagement /></ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}