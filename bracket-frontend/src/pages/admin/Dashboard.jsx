import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

export default function Dashboard() {
  const { admin }              = useAuth();
  const [stats, setStats]      = useState(null);
  const [loading, setLoading]  = useState(true);
  const [syncing, setSyncing]  = useState('');

  useEffect(() => { fetchStats(); }, []);

  async function fetchStats() {
    try {
      const [pending, live, unconfirmed, tournaments] = await Promise.all([
        api.get('/participants/pending-count'),
        api.get('/sync/live-matches'),
        api.get('/sync/finished-unconfirmed'),
        api.get('/tournaments'),
      ]);
      setStats({
        pending:       pending.data.pending,
        liveMatches:   live.data.live_matches,
        unconfirmed:   unconfirmed.data.matches,
        tournaments:   tournaments.data.tournaments,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function triggerSync(type) {
    setSyncing(type);
    try {
      await api.post(`/sync/${type}`);
      await fetchStats();
    } catch (err) {
      console.error(err);
    } finally {
      setSyncing('');
    }
  }

  if (loading) return <LoadingSpinner />;

  const activeTournaments = stats?.tournaments?.filter(t => t.status === 'active') || [];

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white text-2xl font-bold">Dashboard</h1>
            <p className="text-slate-400 text-sm mt-1">
              Welcome back, <span className="text-gold">{admin?.username}</span>
              {admin?.role === 'super_admin' && (
                <span className="ml-2 text-xs bg-gold/20 text-gold px-2 py-0.5 rounded-full">Super Admin</span>
              )}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => triggerSync('fixtures')}
              disabled={!!syncing}
              className="text-sm bg-border hover:bg-slate-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-colors"
            >
              {syncing === 'fixtures' ? 'Syncing...' : '🔄 Sync Fixtures'}
            </button>
            <button
              onClick={() => triggerSync('results')}
              disabled={!!syncing}
              className="text-sm bg-border hover:bg-slate-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-colors"
            >
              {syncing === 'results' ? 'Syncing...' : '🔄 Sync Results'}
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard label="Active Tournaments" value={activeTournaments.length} color="text-gold" />
          <StatCard label="Pending Approvals"  value={stats?.pending || 0}      color="text-yellow-400" alert={stats?.pending > 0} />
          <StatCard label="Live Matches"        value={stats?.liveMatches?.length || 0} color="text-live" />
          <StatCard label="Awaiting Confirmation" value={stats?.unconfirmed?.length || 0} color="text-orange-400" alert={stats?.unconfirmed?.length > 0} />
        </div>

        <div className="grid md:grid-cols-2 gap-6">

          {/* Live Matches */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-live rounded-full animate-pulse" />
              Live Matches
            </h2>
            {stats?.liveMatches?.length === 0 ? (
              <p className="text-slate-500 text-sm">No matches currently live</p>
            ) : (
              <div className="space-y-3">
                {stats.liveMatches.map(match => (
                  <div key={match.id} className="bg-navy rounded-lg p-3 flex items-center justify-between">
                    <div className="text-sm">
                      <span className="text-white">{match.home_team?.name}</span>
                      <span className="text-gold font-bold mx-2">
                        {match.home_score ?? 0} - {match.away_score ?? 0}
                      </span>
                      <span className="text-white">{match.away_team?.name}</span>
                    </div>
                    <span className="text-xs bg-live/20 text-live px-2 py-0.5 rounded-full">LIVE</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Awaiting Confirmation */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4">⏳ Awaiting Winner Confirmation</h2>
            {stats?.unconfirmed?.length === 0 ? (
              <p className="text-slate-500 text-sm">No matches waiting for confirmation</p>
            ) : (
              <div className="space-y-3">
                {stats.unconfirmed.slice(0, 5).map(match => (
                  <div key={match.id} className="bg-navy rounded-lg p-3 flex items-center justify-between">
                    <div className="text-sm">
                      <span className="text-white">{match.home_team?.name}</span>
                      <span className="text-slate-400 mx-2">
                        {match.home_score} - {match.away_score}
                      </span>
                      <span className="text-white">{match.away_team?.name}</span>
                    </div>
                    <Link
                      to="/admin/matches"
                      className="text-xs bg-gold/20 text-gold hover:bg-gold/30 px-2 py-0.5 rounded-full transition-colors"
                    >
                      Confirm
                    </Link>
                  </div>
                ))}
                {stats.unconfirmed.length > 5 && (
                  <Link to="/admin/matches" className="text-gold text-xs hover:underline">
                    View all {stats.unconfirmed.length} matches →
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Tournaments */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-white font-semibold">🏆 Tournaments</h2>
              <Link to="/admin/tournaments" className="text-gold text-xs hover:underline">Manage →</Link>
            </div>
            {stats?.tournaments?.length === 0 ? (
              <p className="text-slate-500 text-sm">No tournaments yet</p>
            ) : (
              <div className="space-y-2">
                {stats.tournaments.slice(0, 5).map(t => (
                  <div key={t.id} className="flex items-center justify-between">
                    <span className="text-slate-300 text-sm">{t.name}</span>
                    <StatusBadge status={t.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Links */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h2 className="text-white font-semibold mb-4">⚡ Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <QuickLink to="/admin/tournaments"  label="+ New Tournament" />
              <QuickLink to="/admin/participants" label="👥 Participants"  />
              <QuickLink to="/admin/matches"      label="✅ Confirm Winners" />
              <QuickLink to="/"                   label="🌐 View Homepage"  />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color, alert }) {
  return (
    <div className={`bg-card border rounded-xl p-5 ${alert ? 'border-yellow-600' : 'border-border'}`}>
      <div className={`text-3xl font-bold ${color}`}>{value}</div>
      <div className="text-slate-400 text-xs mt-1">{label}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    active:    'bg-live/20 text-live',
    setup:     'bg-yellow-900/40 text-yellow-400',
    completed: 'bg-slate-700 text-slate-400',
    reset:     'bg-red-900/40 text-red-400',
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${map[status] || 'bg-slate-700 text-slate-400'}`}>
      {status}
    </span>
  );
}

function QuickLink({ to, label }) {
  return (
    <Link
      to={to}
      className="bg-navy hover:bg-border border border-border text-slate-300 hover:text-white text-sm px-3 py-2.5 rounded-lg transition-colors text-center"
    >
      {label}
    </Link>
  );
}