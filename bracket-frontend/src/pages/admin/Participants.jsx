import { useState, useEffect } from 'react';
import api from '../../services/api';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

export default function Participants() {
  const [participants, setParticipants]             = useState([]);
  const [tournaments, setTournaments]               = useState([]);
  const [unassigned, setUnassigned]                 = useState([]);
  const [teams, setTeams]                           = useState([]);
  const [loading, setLoading]                       = useState(true);
  const [filter, setFilter]                         = useState('all');
  const [selectedTournament, setSelectedTournament] = useState('');
  const [assignForm, setAssignForm]                 = useState({ user_id: '', team_id: '' });
  const [showAssign, setShowAssign]                 = useState(false);
  const [working, setWorking]                       = useState('');
  const [error, setError]                           = useState('');
  const [success, setSuccess]                       = useState('');

  useEffect(() => { fetchAll(); }, []);
  useEffect(() => {
    if (selectedTournament) fetchAssignmentData();
  }, [selectedTournament]);

  async function fetchAll() {
    try {
      const [p, t] = await Promise.all([
        api.get('/participants'),
        api.get('/tournaments'),
      ]);
      setParticipants(p.data.participants);
      const active = t.data.tournaments.filter(t => t.status === 'active');
      setTournaments(active);
      if (active.length > 0) setSelectedTournament(active[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAssignmentData() {
    try {
      const [u, t] = await Promise.all([
        api.get(`/assignments/${selectedTournament}/unassigned-participants`),
        api.get(`/assignments/${selectedTournament}/teams-with-owners`),
      ]);
      setUnassigned(u.data.participants);
      setTeams(t.data.teams);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleApprove(id, username) {
    setWorking(id + '-approve');
    setError(''); setSuccess('');
    try {
      await api.patch(`/participants/${id}/approve`);
      setSuccess(`${username} approved successfully`);
      await fetchAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to approve');
    } finally {
      setWorking('');
    }
  }

  async function handleReject(id, username) {
    if (!confirm(`Reject ${username}? They will be marked as rejected.`)) return;
    setWorking(id + '-reject');
    setError(''); setSuccess('');
    try {
      await api.patch(`/participants/${id}/reject`);
      setSuccess(`${username} rejected`);
      await fetchAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reject');
    } finally {
      setWorking('');
    }
  }

  // Updated handleDelete with stronger confirmation for approved users
  async function handleDelete(id, username, status) {
    const message = status === 'approved'
      ? `⚠️ WARNING: ${username} is an approved participant with a team assignment.\n\nDeleting them will remove their assignment and all their data permanently.\n\nType DELETE to confirm.`
      : `Permanently delete ${username}? This cannot be undone.`;

    if (status === 'approved') {
      const input = prompt(message);
      if (input !== 'DELETE') {
        if (input !== null) alert('Deletion cancelled — you must type DELETE exactly.');
        return;
      }
    } else {
      if (!confirm(message)) return;
    }

    setWorking(id + '-delete');
    setError(''); setSuccess('');
    try {
      await api.delete(`/participants/${id}`);
      setSuccess(`${username} deleted`);
      await fetchAll();
      if (selectedTournament) await fetchAssignmentData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete');
    } finally {
      setWorking('');
    }
  }

  async function handleAssign(e) {
    e.preventDefault();
    setError(''); setWorking('assign');
    try {
      await api.post('/assignments', {
        tournament_id: selectedTournament,
        team_id:       assignForm.team_id,
        user_id:       assignForm.user_id,
      });
      setSuccess('Team assigned successfully');
      setAssignForm({ user_id: '', team_id: '' });
      setShowAssign(false);
      await fetchAll();
      await fetchAssignmentData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to assign team');
    } finally {
      setWorking('');
    }
  }

  async function handleRemoveAssignment(assignmentId) {
    if (!confirm('Remove this team assignment?')) return;
    setWorking('unassign');
    try {
      await api.delete(`/assignments/${assignmentId}`);
      setSuccess('Assignment removed');
      await fetchAssignmentData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove');
    } finally {
      setWorking('');
    }
  }

  const filtered = participants.filter(p => {
    if (filter === 'pending')  return p.status === 'pending';
    if (filter === 'approved') return p.status === 'approved';
    if (filter === 'rejected') return p.status === 'rejected';
    return true;
  });

  const pendingCount  = participants.filter(p => p.status === 'pending').length;
  const approvedCount = participants.filter(p => p.status === 'approved').length;
  const rejectedCount = participants.filter(p => p.status === 'rejected').length;

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white text-2xl font-bold">Participants</h1>
            <p className="text-slate-400 text-sm mt-1">
              {approvedCount} approved ·{' '}
              {pendingCount > 0 && (
                <span className="text-yellow-400">{pendingCount} pending · </span>
              )}
              {rejectedCount > 0 && (
                <span className="text-red-400">{rejectedCount} rejected</span>
              )}
            </p>
          </div>
          {selectedTournament && (
            <button
              onClick={() => { setShowAssign(!showAssign); setError(''); }}
              className="bg-gold hover:bg-yellow-400 text-black font-bold px-5 py-2 rounded-lg text-sm transition-colors"
            >
              {showAssign ? '✕ Cancel' : '+ Assign Team'}
            </button>
          )}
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

        {/* Assign Form */}
        {showAssign && (
          <div className="bg-card border border-gold/30 rounded-xl p-6 mb-6">
            <h2 className="text-white font-semibold mb-4">Assign Team to Participant</h2>
            <form onSubmit={handleAssign} className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="text-slate-400 text-sm block mb-1.5">Tournament</label>
                <select
                  value={selectedTournament}
                  onChange={e => setSelectedTournament(e.target.value)}
                  className="w-full bg-navy border border-border rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-gold"
                >
                  {tournaments.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1.5">
                  Participant <span className="text-slate-500">({unassigned.length} unassigned)</span>
                </label>
                <select
                  value={assignForm.user_id}
                  onChange={e => setAssignForm({ ...assignForm, user_id: e.target.value })}
                  className="w-full bg-navy border border-border rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-gold"
                  required
                >
                  <option value="">Select participant...</option>
                  {unassigned.map(u => (
                    <option key={u.id} value={u.id}>{u.username}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-sm block mb-1.5">Team</label>
                <select
                  value={assignForm.team_id}
                  onChange={e => setAssignForm({ ...assignForm, team_id: e.target.value })}
                  className="w-full bg-navy border border-border rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-gold"
                  required
                >
                  <option value="">Select team...</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.team_owners?.length > 0 ? `(${t.team_owners.length} owner${t.team_owners.length > 1 ? 's' : ''})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={!!working}
                  className="bg-gold hover:bg-yellow-400 disabled:opacity-50 text-black font-bold px-6 py-2.5 rounded-lg text-sm transition-colors"
                >
                  {working === 'assign' ? 'Assigning...' : 'Assign Team'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">

          {/* Participants List */}
          <div className="lg:col-span-2">
            {/* Filter Tabs */}
            <div className="flex gap-2 mb-4 flex-wrap">
              {[
                { key: 'all',      label: `All (${participants.length})` },
                { key: 'pending',  label: `Pending (${pendingCount})`,  alert: pendingCount > 0 },
                { key: 'approved', label: `Approved (${approvedCount})` },
                { key: 'rejected', label: `Rejected (${rejectedCount})` },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`px-4 py-1.5 rounded-lg text-sm transition-colors ${
                    filter === tab.key
                      ? 'bg-gold text-black font-semibold'
                      : tab.alert
                      ? 'bg-yellow-900/40 border border-yellow-600 text-yellow-400 hover:text-white'
                      : 'bg-card border border-border text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* List */}
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <div className="text-4xl mb-3">👥</div>
                <p>No participants {filter !== 'all' ? `with status "${filter}"` : 'yet'}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map(p => (
                  <div
                    key={p.id}
                    className={`bg-card border rounded-xl p-4 flex items-center justify-between gap-3 ${
                      p.status === 'rejected' ? 'border-red-900/40 opacity-60' :
                      p.status === 'pending'  ? 'border-yellow-800/40' :
                      'border-border'
                    }`}
                  >
                    {/* Avatar + Info */}
                    <div className="flex items-center gap-3 min-w-0">
                      {p.photo_url ? (
                        <img
                          src={p.photo_url}
                          alt={p.username}
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                          onError={e => { e.target.style.display='none'; }}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold flex-shrink-0">
                          {p.username[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className={`font-medium truncate ${p.status === 'rejected' ? 'line-through text-slate-500' : 'text-white'}`}>
                          {p.username}
                        </div>
                        <div className="text-slate-500 text-xs mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>Registered {new Date(p.created_at).toLocaleDateString()}</span>
                          {p.preferred_team_name && !p.team_owners?.length && (
                            <span className="text-yellow-400">· Prefers: {p.preferred_team_name}</span>
                          )}
                          {p.team_owners?.length > 0 && (
                            <span className="text-gold">· {p.team_owners[0].team?.name}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusBadge status={p.status} />

                      {p.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleApprove(p.id, p.username)}
                            disabled={!!working}
                            className="text-xs bg-live/20 hover:bg-live/30 text-live px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold"
                          >
                            {working === p.id + '-approve' ? '...' : '✓ Approve'}
                          </button>
                          <button
                            onClick={() => handleReject(p.id, p.username)}
                            disabled={!!working}
                            className="text-xs bg-red-900/30 hover:bg-red-900/50 text-red-400 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 font-semibold"
                          >
                            {working === p.id + '-reject' ? '...' : '✗ Reject'}
                          </button>
                        </>
                      )}

                      {p.status === 'approved' && p.team_owners?.length > 0 && (
                        <button
                          onClick={() => handleRemoveAssignment(p.team_owners[0].id)}
                          disabled={!!working}
                          className="text-xs bg-border hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                        >
                          Unassign
                        </button>
                      )}

                      {/* Updated delete button - always shown, no conditional wrapper */}
                      <button
                        onClick={() => handleDelete(p.id, p.username, p.status)}
                        disabled={!!working}
                        className="text-xs bg-red-900/20 hover:bg-red-900/40 text-red-500 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                        title="Permanently delete"
                      >
                        {working === p.id + '-delete' ? '...' : '🗑'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Teams Panel */}
          <div>
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold">Teams</h2>
                {tournaments.length > 1 && (
                  <select
                    value={selectedTournament}
                    onChange={e => setSelectedTournament(e.target.value)}
                    className="bg-navy border border-border rounded-lg px-2 py-1 text-white text-xs focus:outline-none"
                  >
                    {tournaments.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {teams.length === 0 ? (
                <p className="text-slate-500 text-sm">No active tournaments</p>
              ) : (
                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {teams.map(t => (
                    <div
                      key={t.id}
                      className={`rounded-lg p-3 border ${
                        t.is_eliminated ? 'border-red-900/40 opacity-40' : 'border-border'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {t.logo_url && (
                          <img src={t.logo_url} alt={t.name} className="w-5 h-5 object-contain" />
                        )}
                        <span className={`text-sm font-medium truncate ${
                          t.is_eliminated ? 'line-through text-slate-500' : 'text-white'
                        }`}>
                          {t.name}
                        </span>
                      </div>
                      {t.team_owners?.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {t.team_owners.map(o => (
                            <span key={o.id} className="text-xs bg-gold/10 text-gold px-2 py-0.5 rounded-full">
                              {o.user?.username}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">No owner</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    approved: 'bg-live/20 text-live',
    pending:  'bg-yellow-900/40 text-yellow-400',
    rejected: 'bg-red-900/40 text-red-400',
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${map[status] || 'bg-slate-700 text-slate-400'}`}>
      {status}
    </span>
  );
}