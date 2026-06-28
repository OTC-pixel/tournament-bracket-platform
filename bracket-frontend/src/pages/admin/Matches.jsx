import { useState, useEffect } from 'react';
import api from '../../services/api';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

export default function Matches() {
  const [matches, setMatches]           = useState([]);
  const [liveMatches, setLiveMatches]   = useState([]);
  const [tournaments, setTournaments]   = useState([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [filter, setFilter]             = useState('unconfirmed');
  const [loading, setLoading]           = useState(true);
  const [confirming, setConfirming]     = useState('');
  const [error, setError]               = useState('');
  const [success, setSuccess]           = useState('');

  useEffect(() => { fetchAll(); }, []);
  useEffect(() => {
    if (selectedTournament) fetchMatches();
  }, [selectedTournament, filter]);

  async function fetchAll() {
    try {
      const [t, live, unconfirmed] = await Promise.all([
        api.get('/tournaments'),
        api.get('/sync/live-matches'),
        api.get('/sync/finished-unconfirmed'),
      ]);
      const active = t.data.tournaments.filter(t => t.status === 'active');
      setTournaments(active);
      setLiveMatches(live.data.live_matches || []);
      if (active.length > 0) {
        setSelectedTournament(active[0].id);
      }
      setMatches(unconfirmed.data.matches || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchMatches() {
    try {
      if (filter === 'unconfirmed') {
        const res = await api.get('/sync/finished-unconfirmed');
        setMatches(res.data.matches || []);
      } else {
        const res = await api.get(`/tournaments/${selectedTournament}/bracket`);
        const bracket = res.data.bracket;
        // Merge the slot's resolved team data (home_team/away_team) into the
        // match object — slot.match only has FK ids, the names/logos live on the slot
        const allMatches = Object.values(bracket).flat()
          .filter(slot => slot.match)
          .map(slot => ({
            ...slot.match,
            home_team: slot.home_team,
            away_team: slot.away_team,
            home_label: slot.home_label,
            away_label: slot.away_label,
          }));
        if (filter === 'live')      setMatches(allMatches.filter(m => m.status === 'live'));
        if (filter === 'scheduled') setMatches(allMatches.filter(m => m.status === 'scheduled'));
        if (filter === 'finished')  setMatches(allMatches.filter(m => m.status === 'finished'));
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function confirmWinner(matchId, teamId, teamName) {
    if (!confirm(`Confirm ${teamName} as the winner? This will advance them in the bracket.`)) return;
    setError('');
    setConfirming(matchId);
    try {
      await api.post(`/matches/${matchId}/confirm-winner`, { winner_team_id: teamId });
      setSuccess(`${teamName} confirmed as winner and advanced in the bracket`);
      await fetchMatches();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to confirm winner');
    } finally {
      setConfirming('');
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-white text-2xl font-bold">Matches</h1>
            <p className="text-slate-400 text-sm mt-1">
              {liveMatches.length > 0 && (
                <span className="text-live">● {liveMatches.length} live right now · </span>
              )}
              Manage results and confirm winners
            </p>
          </div>
          {tournaments.length > 1 && (
            <select
              value={selectedTournament}
              onChange={e => setSelectedTournament(e.target.value)}
              className="bg-card border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
            >
              {tournaments.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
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

        {/* Live Matches Banner */}
        {liveMatches.length > 0 && (
          <div className="bg-live/10 border border-live/30 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 bg-live rounded-full animate-pulse" />
              <span className="text-live font-semibold text-sm">Live Now</span>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {liveMatches.map(match => (
                <div key={match.id} className="bg-navy rounded-lg p-3 flex items-center justify-between">
                  <div className="text-sm">
                    <span className="text-white">{match.home_team?.name}</span>
                    <span className="text-gold font-bold mx-3 text-lg">
                      {match.home_score ?? 0} - {match.away_score ?? 0}
                    </span>
                    <span className="text-white">{match.away_team?.name}</span>
                  </div>
                  <span className="text-xs bg-live/20 text-live px-2 py-0.5 rounded-full animate-pulse">
                    LIVE
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {[
            { key: 'unconfirmed', label: '⏳ Awaiting Confirmation' },
            { key: 'live',        label: '🔴 Live' },
            { key: 'scheduled',   label: '📅 Scheduled' },
            { key: 'finished',    label: '✅ Finished' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                filter === tab.key
                  ? 'bg-gold text-black font-semibold'
                  : 'bg-card border border-border text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Matches List */}
        {matches.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <div className="text-5xl mb-4">
              {filter === 'unconfirmed' ? '✅' : '📅'}
            </div>
            <p>
              {filter === 'unconfirmed'
                ? 'No matches waiting for confirmation'
                : `No ${filter} matches found`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map(match => (
              <MatchCard
                key={match.id}
                match={match}
                confirming={confirming}
                onConfirm={confirmWinner}
                showConfirm={filter === 'unconfirmed'}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MatchCard({ match, confirming, onConfirm, showConfirm }) {
  const isConfirming = confirming === match.id;

  const scoreDisplay = () => {
    if (match.home_score_pen != null) {
      return `${match.home_score} (${match.home_score_pen}) - (${match.away_score_pen}) ${match.away_score}`;
    }
    if (match.home_score_et != null) {
      // FIX: show the actual extra-time score, not the (tied) 90-minute score
      return `${match.home_score_et} - ${match.away_score_et} (AET)`;
    }
    if (match.home_score != null) {
      return `${match.home_score} - ${match.away_score}`;
    }
    return 'vs';
  };

  return (
    <div className={`bg-card border rounded-xl p-5 ${
      match.status === 'live' ? 'border-live/40' : 'border-border'
    }`}>
      {/* Stage + Status */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-slate-400 text-xs">
          {match.stage?.replace(/_/g, ' ')}
          {match.kickoff_at && ` · ${new Date(match.kickoff_at).toLocaleString()}`}
        </span>
        <StatusPill status={match.status} />
      </div>

      {/* Teams + Score */}
      <div className="flex items-center justify-between gap-4">

        {/* Home Team */}
        <div className="flex-1 text-right">
          <div className="flex items-center justify-end gap-3">
            <div>
              <div className="text-white font-semibold">{match.home_team?.name || match.home_label || '??'}</div>
              {match.home_team?.short_code && (
                <div className="text-slate-500 text-xs">{match.home_team.short_code}</div>
              )}
            </div>
            {match.home_team?.logo_url && (
              <img src={match.home_team.logo_url} alt={match.home_team.name} className="w-10 h-10 object-contain" />
            )}
          </div>
        </div>

        {/* Score */}
        <div className="text-center min-w-[80px]">
          <div className="text-gold font-bold text-xl">{scoreDisplay()}</div>
        </div>

        {/* Away Team */}
        <div className="flex-1 text-left">
          <div className="flex items-center gap-3">
            {match.away_team?.logo_url && (
              <img src={match.away_team.logo_url} alt={match.away_team.name} className="w-10 h-10 object-contain" />
            )}
            <div>
              <div className="text-white font-semibold">{match.away_team?.name || match.away_label || '??'}</div>
              {match.away_team?.short_code && (
                <div className="text-slate-500 text-xs">{match.away_team.short_code}</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Winner Buttons */}
      {showConfirm && match.home_team && match.away_team && (
        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-slate-400 text-xs mb-3 text-center">
            Confirm winner to advance team in bracket
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => onConfirm(match.id, match.home_team.id, match.home_team.name)}
              disabled={!!confirming}
              className="flex-1 bg-gold/10 hover:bg-gold/20 border border-gold/30 text-gold text-sm font-semibold py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {isConfirming ? 'Confirming...' : `✓ ${match.home_team.name} Won`}
            </button>
            <button
              onClick={() => onConfirm(match.id, match.away_team.id, match.away_team.name)}
              disabled={!!confirming}
              className="flex-1 bg-gold/10 hover:bg-gold/20 border border-gold/30 text-gold text-sm font-semibold py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {isConfirming ? 'Confirming...' : `✓ ${match.away_team.name} Won`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const map = {
    live:      'bg-live/20 text-live',
    finished:  'bg-slate-700 text-slate-300',
    scheduled: 'bg-blue-900/40 text-blue-400',
    postponed: 'bg-orange-900/40 text-orange-400',
    cancelled: 'bg-red-900/40 text-red-400',
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full ${map[status] || 'bg-slate-700 text-slate-400'}`}>
      {status?.toUpperCase()}
    </span>
  );
}
