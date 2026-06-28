import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { admin, logout } = useAuth();
  const location          = useLocation();
  const isAdminArea       = location.pathname.startsWith('/admin');

  // ── Admin area, not logged in — login page ────────────────
  if (isAdminArea && !admin) {
    return (
      <nav className="bg-card border-b border-border px-6 py-3 flex items-center justify-between">
        <Link to="/" className="text-gold font-bold text-lg tracking-wide">
          ⚽ BRACKET CHALLENGE
        </Link>
        <Link to="/" className="text-slate-400 hover:text-white text-sm transition-colors">
          ← Back to Bracket
        </Link>
      </nav>
    );
  }

  // ── Admin area, logged in — full admin nav ────────────────
  if (isAdminArea && admin) {
    return (
      <nav className="bg-card border-b border-border px-6 py-3 flex items-center justify-between">
        <Link to="/" className="text-gold font-bold text-lg tracking-wide">
          ⚽ BRACKET CHALLENGE
        </Link>
        <div className="flex items-center gap-4 flex-wrap">
          <Link to="/admin/dashboard"    className="text-slate-300 hover:text-white text-sm transition-colors">Dashboard</Link>
          <Link to="/admin/tournaments"  className="text-slate-300 hover:text-white text-sm transition-colors">Tournaments</Link>
          <Link to="/admin/participants" className="text-slate-300 hover:text-white text-sm transition-colors">Participants</Link>
          <Link to="/admin/matches"      className="text-slate-300 hover:text-white text-sm transition-colors">Matches</Link>
          {admin.role === 'super_admin' && (
            <Link to="/admin/admins" className="text-slate-300 hover:text-white text-sm transition-colors">Admins</Link>
          )}
          <div className="h-4 w-px bg-border" />
          <span className="text-slate-500 text-xs">{admin.username}</span>
          <button
            onClick={logout}
            className="text-xs bg-red-900/40 hover:bg-red-900/60 text-red-400 px-3 py-1.5 rounded-lg transition-colors"
          >
            Logout
          </button>
        </div>
      </nav>
    );
  }

  // ── Public area ───────────────────────────────────────────
  // NOTE: this is the ONLY persistent nav shown on the homepage
  // regardless of whether any tournaments are active — so the
  // admin login link MUST live here, not in a page-specific footer,
  // or it disappears whenever Home.jsx hits its "no tournaments" state.
  return (
    <nav className="bg-card border-b border-border px-6 py-3 flex items-center justify-between">
      <Link to="/" className="text-gold font-bold text-lg tracking-wide">
        ⚽ BRACKET CHALLENGE
      </Link>
      <div className="flex items-center gap-3">
        <Link to="/" className="text-slate-300 hover:text-white text-sm transition-colors">
          Home
        </Link>
        <Link
          to="/register"
          className="bg-gold hover:bg-yellow-400 text-black font-bold text-sm px-4 py-1.5 rounded-lg transition-colors"
        >
          Join Challenge
        </Link>
        {admin ? (
          <Link
            to="/admin/dashboard"
            className="text-slate-400 hover:text-white text-xs border border-border hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors"
          >
            Dashboard
          </Link>
        ) : (
          <Link
            to="/admin/login"
            className="text-slate-500 hover:text-slate-300 text-xs transition-colors"
          >
            Admin
          </Link>
        )}
      </div>
    </nav>
  );
}
