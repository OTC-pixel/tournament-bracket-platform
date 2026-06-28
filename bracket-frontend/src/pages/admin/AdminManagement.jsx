import { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

export default function AdminManagement() {
  const { admin: currentAdmin }       = useAuth();
  const [admins, setAdmins]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [working, setWorking]         = useState('');
  const [showForm, setShowForm]       = useState(false);
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [form, setForm]               = useState({
    username: '', email: '', password: '', confirmPassword: '', role: 'admin'
  });
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => { fetchAdmins(); }, []);

  async function fetchAdmins() {
    try {
      const res = await api.get('/auth/admins');
      setAdmins(res.data.admins);
    } catch (err) {
      setError('Failed to load admins');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError(''); setSuccess('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setWorking('create');
    try {
      await api.post('/auth/admins', {
        username: form.username.trim(),
        email:    form.email.trim(),
        password: form.password,
        role:     form.role,
      });
      setSuccess(`Admin "${form.username}" created successfully`);
      setForm({ username: '', email: '', password: '', confirmPassword: '', role: 'admin' });
      setShowForm(false);
      await fetchAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create admin');
    } finally {
      setWorking('');
    }
  }

  async function handleDeactivate(id, username) {
    if (!confirm(`Deactivate ${username}? They will lose access immediately.`)) return;
    setWorking(id);
    setError(''); setSuccess('');
    try {
      await api.delete(`/auth/admins/${id}`);
      setSuccess(`${username} deactivated`);
      await fetchAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to deactivate');
    } finally {
      setWorking('');
    }
  }

  if (loading) return <LoadingSpinner />;

  const activeAdmins   = admins.filter(a => a.is_active);
  const inactiveAdmins = admins.filter(a => !a.is_active);

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white text-2xl font-bold">Admin Management</h1>
            <p className="text-slate-400 text-sm mt-1">
              {activeAdmins.length} active admin{activeAdmins.length !== 1 ? 's' : ''}
              {inactiveAdmins.length > 0 && (
                <span className="text-slate-600"> · {inactiveAdmins.length} deactivated</span>
              )}
            </p>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setError(''); setSuccess(''); }}
            className="bg-gold hover:bg-yellow-400 text-black font-bold px-5 py-2 rounded-lg text-sm transition-colors"
          >
            {showForm ? '✕ Cancel' : '+ New Admin'}
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="bg-red-900/40 border border-red-700 text-red-300 text-sm px-4 py-3 rounded-lg mb-5">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-900/40 border border-green-700 text-green-300 text-sm px-4 py-3 rounded-lg mb-5">
            ✅ {success}
          </div>
        )}

        {/* Create Form */}
        {showForm && (
          <div className="bg-card border border-gold/30 rounded-xl p-6 mb-6">
            <h2 className="text-white font-semibold mb-1">Create New Admin</h2>
            <p className="text-slate-500 text-xs mb-5">
              Admins can manage participants, assign teams and confirm winners.
              Only super admins can create or remove other admins.
            </p>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-sm block mb-1.5">Username</label>
                  <input
                    type="text"
                    value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                    className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                    placeholder="e.g. john_admin"
                    required
                  />
                </div>
                <div>
                  <label className="text-slate-400 text-sm block mb-1.5">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                    placeholder="admin@example.com"
                    required
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-sm block mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors pr-10"
                      placeholder="Min 8 characters"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
                    >
                      {showPassword ? '🙈' : '👁'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-slate-400 text-sm block mb-1.5">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.confirmPassword}
                    onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
                    className={`w-full bg-navy border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none transition-colors ${
                      form.confirmPassword && form.password !== form.confirmPassword
                        ? 'border-red-600 focus:border-red-500'
                        : 'border-border focus:border-gold'
                    }`}
                    placeholder="Repeat password"
                    required
                  />
                  {form.confirmPassword && form.password !== form.confirmPassword && (
                    <p className="text-red-400 text-xs mt-1">Passwords do not match</p>
                  )}
                </div>
              </div>

              <div className="md:w-1/2">
                <label className="text-slate-400 text-sm block mb-1.5">Role</label>
                <div className="flex gap-3">
                  {[
                    { value: 'admin', label: 'Admin', desc: 'Manage operations' },
                    { value: 'super_admin', label: 'Super Admin', desc: 'Full access', warn: true },
                  ].map(r => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setForm({ ...form, role: r.value })}
                      className={`flex-1 p-3 rounded-lg border text-left transition-colors ${
                        form.role === r.value
                          ? r.warn
                            ? 'border-red-500 bg-red-900/20'
                            : 'border-gold bg-gold/10'
                          : 'border-border hover:border-slate-500'
                      }`}
                    >
                      <div className={`text-sm font-semibold ${
                        form.role === r.value ? (r.warn ? 'text-red-400' : 'text-gold') : 'text-white'
                      }`}>
                        {r.label}
                      </div>
                      <div className="text-slate-500 text-xs mt-0.5">{r.desc}</div>
                    </button>
                  ))}
                </div>
                {form.role === 'super_admin' && (
                  <p className="text-red-400 text-xs mt-2">
                    ⚠️ Super admins have full system access including creating and removing other admins.
                  </p>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={!!working || form.password !== form.confirmPassword}
                  className="bg-gold hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold px-6 py-2.5 rounded-lg text-sm transition-colors"
                >
                  {working === 'create' ? 'Creating...' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Active Admins */}
        <div className="space-y-3 mb-6">
          <h2 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
            Active Admins ({activeAdmins.length})
          </h2>
          {activeAdmins.map(a => (
            <AdminCard
              key={a.id}
              admin={a}
              currentAdminId={currentAdmin?.id}
              working={working}
              onDeactivate={handleDeactivate}
            />
          ))}
        </div>

        {/* Inactive Admins */}
        {inactiveAdmins.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
              Deactivated ({inactiveAdmins.length})
            </h2>
            {inactiveAdmins.map(a => (
              <AdminCard
                key={a.id}
                admin={a}
                currentAdminId={currentAdmin?.id}
                working={working}
                onDeactivate={handleDeactivate}
                inactive
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AdminCard({ admin, currentAdminId, working, onDeactivate, inactive }) {
  const isSelf        = admin.id === currentAdminId;
  const isSuperAdmin  = admin.role === 'super_admin';

  return (
    <div className={`bg-card border rounded-xl p-4 flex items-center justify-between gap-4 ${
      inactive ? 'border-border opacity-50' : 'border-border'
    }`}>
      <div className="flex items-center gap-4 min-w-0">
        {/* Avatar */}
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
          isSuperAdmin ? 'bg-gold/20 text-gold border border-gold/40' : 'bg-indigo-600/30 text-indigo-300 border border-indigo-600/40'
        }`}>
          {admin.username[0].toUpperCase()}
        </div>

        {/* Info */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-white font-semibold">{admin.username}</span>
            {isSelf && (
              <span className="text-xs bg-blue-900/40 text-blue-400 px-2 py-0.5 rounded-full">You</span>
            )}
            <RoleBadge role={admin.role} />
            {inactive && (
              <span className="text-xs bg-red-900/40 text-red-400 px-2 py-0.5 rounded-full">Deactivated</span>
            )}
          </div>
          <div className="text-slate-500 text-xs mt-0.5 flex items-center gap-3">
            <span>{admin.email}</span>
            {admin.last_login_at && (
              <span>Last login: {new Date(admin.last_login_at).toLocaleDateString()}</span>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      {!inactive && !isSelf && !isSuperAdmin && (
        <button
          onClick={() => onDeactivate(admin.id, admin.username)}
          disabled={!!working}
          className="text-xs bg-red-900/20 hover:bg-red-900/40 text-red-400 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 flex-shrink-0"
        >
          {working === admin.id ? 'Deactivating...' : 'Deactivate'}
        </button>
      )}
      {isSuperAdmin && !isSelf && (
        <span className="text-xs text-slate-600 flex-shrink-0">Protected</span>
      )}
    </div>
  );
}

function RoleBadge({ role }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${
      role === 'super_admin'
        ? 'bg-gold/20 text-gold'
        : 'bg-slate-700 text-slate-300'
    }`}>
      {role === 'super_admin' ? '⭐ Super Admin' : 'Admin'}
    </span>
  );
}