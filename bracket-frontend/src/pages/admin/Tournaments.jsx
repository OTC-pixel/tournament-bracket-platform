import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

export default function Tournaments() {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [form, setForm]               = useState({ name: '', year: new Date().getFullYear(), tournament_type: 'club' });
  const [creating, setCreating]       = useState(false);
  const [showForm, setShowForm]       = useState(false);
  const [error, setError]             = useState('');
  const navigate                      = useNavigate();

  useEffect(() => { fetchTournaments(); }, []);

  async function fetchTournaments() {
    try {
      const res = await api.get('/tournaments');
      setTournaments(res.data.tournaments);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await api.post('/tournaments', form);
      navigate(`/admin/tournaments/${res.data.tournament.id}`);
    } catch (err) {
      console.log('Full error:', err.response?.data);
      setError(err.response?.data?.error || 'Failed to create tournament');
    } finally {
      setCreating(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white text-2xl font-bold">Tournaments</h1>
            <p className="text-slate-400 text-sm mt-1">
              {tournaments.length} tournament{tournaments.length !== 1 ? 's' : ''} total
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-gold hover:bg-yellow-400 text-black font-bold px-5 py-2 rounded-lg text-sm transition-colors"
          >
            {showForm ? '✕ Cancel' : '+ New Tournament'}
          </button>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="bg-card border border-gold/30 rounded-xl p-6 mb-6">
            <h2 className="text-white font-semibold mb-1">New Tournament</h2>
            <p className="text-slate-400 text-xs mb-5">
              Fill in the basics — you'll configure stages, teams and bracket in the next step.
            </p>
            {error && (
              <div className="bg-red-900/40 border border-red-700 text-red-300 text-sm px-4 py-3 rounded-lg mb-4">
                {error}
              </div>
            )}
            <form onSubmit={handleCreate} className="grid md:grid-cols-3 gap-4">
              <div className="md:col-span-3">
                <label className="text-slate-400 text-sm block mb-1.5">Tournament Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                  placeholder="e.g. UEFA CHAMPIONS LEAGUE BRACKET CHALLENGE"
                  required
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1.5">Year</label>
                <input
                  type="number"
                  value={form.year}
                  onChange={e => setForm({ ...form, year: parseInt(e.target.value) })}
                  className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                  required
                />
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1.5">Type</label>
                <select
                  value={form.tournament_type}
                  onChange={e => setForm({ ...form, tournament_type: e.target.value })}
                  className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                >
                  <option value="club">Club Competition</option>
                  <option value="national">National Teams</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full bg-gold hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold py-2.5 rounded-lg text-sm transition-colors"
                >
                  {creating ? 'Creating...' : 'Create & Continue Setup →'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tournament List */}
        {tournaments.length === 0 && !showForm ? (
          <div className="text-center py-24 text-slate-500">
            <div className="text-6xl mb-4">🏆</div>
            <p className="text-lg mb-2">No tournaments yet</p>
            <p className="text-sm">
              Click <span className="text-gold">+ New Tournament</span> to get started
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tournaments.map(t => (
              <div
                key={t.id}
                className="bg-card border border-border rounded-xl p-5 flex items-center justify-between hover:border-gold/30 transition-colors group"
              >
                <div className="flex items-center gap-4">
                  {t.logo_url ? (
                    <img src={t.logo_url} alt={t.name} className="w-10 h-10 object-contain" />
                  ) : (
                    <div className="text-3xl">🏆</div>
                  )}
                  <div>
                    <div className="text-white font-semibold group-hover:text-gold transition-colors">
                      {t.name}
                    </div>
                    <div className="text-slate-400 text-sm mt-0.5 flex items-center gap-2">
                      <span>{t.year}</span>
                      <span>·</span>
                      <span>{t.tournament_type === 'national' ? 'National Teams' : 'Club Competition'}</span>
                      {t.starting_stage && (
                        <>
                          <span>·</span>
                          <span>From {t.starting_stage.replace(/_/g, ' ')}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={t.status} />
                  <Link
                    to={`/admin/tournaments/${t.id}`}
                    className="text-sm bg-border hover:bg-slate-600 text-white px-4 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {t.status === 'setup' ? 'Continue Setup →' : 'Manage →'}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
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