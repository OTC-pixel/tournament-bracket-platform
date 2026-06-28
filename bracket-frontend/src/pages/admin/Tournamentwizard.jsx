import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import LoadingSpinner from '../../components/shared/LoadingSpinner';

const STAGES = ['ROUND_OF_64', 'ROUND_OF_32', 'ROUND_OF_16', 'QUARTER_FINALS', 'SEMI_FINALS'];
const SOURCES = [
  { value: 'football-data', label: 'football-data.org',  desc: 'UCL, FA Cup, Copa del Rey, EURO, AFCON' },
  { value: 'worldcup2026',  label: 'WorldCup 2026 API',  desc: 'FIFA World Cup 2026 — no key needed' },
  { value: 'manual',        label: 'Manual Entry',        desc: 'Admin enters teams manually' },
];

export default function TournamentWizard() {
  const { id }                      = useParams();
  const navigate                    = useNavigate();
  const [tournament, setTournament] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [working, setWorking]       = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');

  const [stageForm,  setStageForm]  = useState({ starting_stage: 'ROUND_OF_16' });
  const [sourceForm, setSourceForm] = useState({
    data_source: 'football-data', external_id: '', bbc_tournament_slug: ''
  });

  useEffect(() => { fetchTournament(); }, [id]);

  async function fetchTournament() {
    try {
      const res = await api.get(`/tournaments/${id}`);
      setTournament(res.data.tournament);
    } catch {
      navigate('/admin/tournaments');
    } finally {
      setLoading(false);
    }
  }

  async function handleAction(action) {
    setError(''); setSuccess('');
    setWorking(true);
    try {
      let res;
      switch (action) {
        case 'stage':
          res = await api.patch(`/tournaments/${id}/stage`, stageForm);
          setSuccess('Starting stage saved');
          break;
        case 'source':
          res = await api.patch(`/tournaments/${id}/source`, sourceForm);
          setSuccess('Data source configured');
          break;
        case 'import':
          res = await api.post(`/tournaments/${id}/import-teams`);
          setSuccess(`${res.data.teams?.length || 0} teams imported successfully`);
          break;
        case 'bracket':
          res = await api.post(`/tournaments/${id}/generate-bracket`);
          setSuccess('Bracket generated! Tournament is now active.');
          break;
      }
      await fetchTournament();
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setWorking(false);
    }
  }

  async function handleCustomize(data) {
    setError(''); setSuccess('');
    setWorking(true);
    try {
      await api.patch(`/tournaments/${id}/customize`, data);
      setSuccess('Tournament customized successfully');
      await fetchTournament();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save');
    } finally {
      setWorking(false);
    }
  }

  async function handleReset() {
    if (!confirm('Reset this tournament? All teams, matches and bracket data will be deleted. Participants are preserved.')) return;
    setWorking(true);
    try {
      await api.delete(`/tournaments/${id}/reset`);
      await fetchTournament();
      setSuccess('Tournament reset successfully');
    } catch (err) {
      setError(err.response?.data?.error || 'Reset failed');
    } finally {
      setWorking(false);
    }
  }

  if (loading) return <LoadingSpinner />;
  if (!tournament) return null;

  const isActive = tournament.status === 'active';

  return (
    <div className="min-h-screen bg-navy p-6">
      <div className="max-w-3xl mx-auto">

        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin/tournaments')}
            className="text-slate-400 hover:text-white text-sm mb-3 flex items-center gap-1 transition-colors"
          >
            ← Back to Tournaments
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-white text-2xl font-bold">{tournament.name}</h1>
              <p className="text-slate-400 text-sm mt-1">{tournament.year} · Setup Wizard</p>
            </div>
            <StatusBadge status={tournament.status} />
          </div>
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

        <div className="space-y-4">

          {/* Step 2 — Starting Stage */}
          <WizardStep number={2} title="Knockout Starting Stage" done={!!tournament.starting_stage}>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              {STAGES.map(stage => (
                <button
                  key={stage}
                  onClick={() => setStageForm({ starting_stage: stage })}
                  className={`py-2.5 px-3 rounded-lg text-sm border transition-colors ${
                    stageForm.starting_stage === stage
                      ? 'border-gold bg-gold/10 text-gold'
                      : 'border-border text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {stage.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
            {tournament.starting_stage && (
              <p className="text-slate-400 text-sm mb-3">
                Current: <span className="text-gold">{tournament.starting_stage.replace(/_/g, ' ')}</span>
              </p>
            )}
            <ActionButton onClick={() => handleAction('stage')} loading={working} label="Save Stage" />
          </WizardStep>

          {/* Step 3 — Data Source */}
          <WizardStep number={3} title="Data Source" done={!!tournament.data_source && !!tournament.external_id}>
            <div className="space-y-3 mb-4">
              {SOURCES.map(s => (
                <button
                  key={s.value}
                  onClick={() => setSourceForm({ ...sourceForm, data_source: s.value })}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    sourceForm.data_source === s.value
                      ? 'border-gold bg-gold/10'
                      : 'border-border hover:border-slate-500'
                  }`}
                >
                  <div className="text-white text-sm font-medium">{s.label}</div>
                  <div className="text-slate-400 text-xs mt-0.5">{s.desc}</div>
                </button>
              ))}
            </div>
            {sourceForm.data_source !== 'manual' && (
              <div className="grid md:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="text-slate-400 text-xs block mb-1">
                    Competition Code / External ID
                    {sourceForm.data_source === 'football-data' && (
                      <span className="ml-1 text-gold">e.g. CL, FAC, WC</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={sourceForm.external_id}
                    onChange={e => setSourceForm({ ...sourceForm, external_id: e.target.value })}
                    className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
                    placeholder={sourceForm.data_source === 'football-data' ? 'CL' : 'worldcup2026'}
                  />
                </div>
                <div>
                  <label className="text-slate-400 text-xs block mb-1">BBC Tournament Slug (optional)</label>
                  <input
                    type="text"
                    value={sourceForm.bbc_tournament_slug}
                    onChange={e => setSourceForm({ ...sourceForm, bbc_tournament_slug: e.target.value })}
                    className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
                    placeholder="e.g. world-cup"
                  />
                </div>
              </div>
            )}
            <ActionButton onClick={() => handleAction('source')} loading={working} label="Save Data Source" />
          </WizardStep>

          {/* Step 4 — Import Teams */}
          <WizardStep number={4} title="Import Teams" done={tournament.teams?.length > 0}>
            {tournament.teams?.length > 0 && (
              <p className="text-slate-400 text-sm mb-3">
                <span className="text-gold font-semibold">{tournament.teams.length}</span> teams imported
              </p>
            )}
            {tournament.teams?.length > 0 && (
              <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mb-4 max-h-48 overflow-y-auto">
                {tournament.teams.map(t => (
                  <div key={t.id} className="bg-navy rounded-lg px-3 py-2 text-xs text-slate-300 flex items-center gap-2">
                    {t.logo_url && (
                      <img src={t.logo_url} alt={t.name} className="w-4 h-4 object-contain" />
                    )}
                    <span className="truncate">{t.short_code || t.name}</span>
                  </div>
                ))}
              </div>
            )}
            <ActionButton
              onClick={() => handleAction('import')}
              loading={working}
              label={tournament.teams?.length > 0 ? 'Re-import Teams' : 'Import Teams'}
            />
          </WizardStep>

          {/* Step 5 — Generate Bracket */}
          <WizardStep number={5} title="Generate Bracket" done={isActive}>
            {isActive ? (
              <div>
                <p className="text-green-400 text-sm mb-4">✅ Bracket is live and tournament is active</p>
                <button
                  onClick={() => navigate('/admin/tournaments')}
                  className="bg-gold hover:bg-yellow-400 text-black font-bold text-sm px-6 py-2.5 rounded-lg transition-colors"
                >
                  ✅ Finish Setup — Back to Tournaments
                </button>
              </div>
            ) : (
              <p className="text-slate-400 text-sm mb-4">
                This will generate all bracket slots and activate the tournament. Complete steps 2–4 first.
              </p>
            )}
            {!isActive && (
              <ActionButton
                onClick={() => handleAction('bracket')}
                loading={working}
                label="Generate Bracket & Activate"
              />
            )}
          </WizardStep>

          {/* Step 6 — Customize */}
          <WizardStep
            number={6}
            title="Customize Tournament"
            done={!!(tournament.trophy_url || tournament.final_city || tournament.logo_url)}
          >
            <CustomizeStep
              tournament={tournament}
              onSave={handleCustomize}
              working={working}
            />
          </WizardStep>

          {/* Step 7 — Bracket Slot Assignment (only when active) */}
          {isActive && (
            <WizardStep
              number={7}
              title="Assign Fixtures to Bracket Positions"
              done={false}
            >
              <p className="text-slate-400 text-sm mb-4">
                Fixtures have been synced from the API. Assign each fixture to its correct bracket slot
                position to match the official draw order. Each slot must be assigned exactly one fixture.
              </p>
              <BracketAssignmentStep
                tournamentId={id}
                onSuccess={(msg) => setSuccess(msg)}
                onError={(msg) => setError(msg)}
              />
            </WizardStep>
          )}

          {/* Reset — danger zone */}
          {isActive && (
            <div className="bg-red-900/20 border border-red-800 rounded-xl p-5">
              <h3 className="text-red-400 font-semibold mb-2">⚠️ Danger Zone</h3>
              <p className="text-slate-400 text-sm mb-4">
                Reset clears all teams, matches, bracket and events. Participants are preserved.
              </p>
              <button
                onClick={handleReset}
                disabled={working}
                className="bg-red-800 hover:bg-red-700 disabled:opacity-50 text-white text-sm px-4 py-2 rounded-lg transition-colors"
              >
                Reset Tournament
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ── Bracket Assignment Step ───────────────────────────────────
function BracketAssignmentStep({ tournamentId, onSuccess, onError }) {
  const [slots, setSlots]       = useState([]);
  const [fixtures, setFixtures] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  // assignments: { [slot_id]: match_id }
  const [assignments, setAssignments] = useState({});

  useEffect(() => { fetchData(); }, [tournamentId]);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await api.get(`/tournaments/${tournamentId}/bracket-slots`);
      setSlots(res.data.slots || []);
      setFixtures(res.data.fixtures || []);

      // Pre-fill any slots already assigned
      const existing = {};
      for (const slot of res.data.slots || []) {
        if (slot.match_id) existing[slot.id] = slot.match_id;
      }
      setAssignments(existing);
    } catch (err) {
      onError(err.response?.data?.error || 'Failed to load bracket slots');
    } finally {
      setLoading(false);
    }
  }

  function handleAssign(slotId, matchId) {
    setAssignments(prev => ({ ...prev, [slotId]: matchId || null }));
  }

  async function handleSave() {
    // Build assignments array, skip unset slots
    const payload = Object.entries(assignments)
      .filter(([, match_id]) => match_id)
      .map(([slot_id, match_id]) => ({ slot_id, match_id }));

    if (!payload.length) {
      onError('No assignments to save — select a fixture for each slot first');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post(`/tournaments/${tournamentId}/bracket-slots`, {
        assignments: payload,
      });
      onSuccess(res.data.message || 'Bracket positions assigned successfully');
      await fetchData(); // refresh to reflect saved state
    } catch (err) {
      onError(err.response?.data?.error || 'Failed to save assignments');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-slate-400 text-sm py-4">Loading slots and fixtures...</div>;

  if (!fixtures.length) {
    return (
      <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-4 text-yellow-300 text-sm">
        ⚠️ No fixtures synced yet for this stage. Run a fixture sync first, then return here to assign positions.
      </div>
    );
  }

  if (!slots.length) {
    return (
      <div className="bg-red-900/20 border border-red-700 rounded-lg p-4 text-red-300 text-sm">
        No bracket slots found. Make sure the bracket was generated in Step 5.
      </div>
    );
  }

  // Track which fixtures are already used (to warn about duplicates)
  const usedMatchIds = new Set(Object.values(assignments).filter(Boolean));
  const assignedCount = Object.values(assignments).filter(Boolean).length;

  return (
    <div className="space-y-4">

      {/* Progress indicator */}
      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
        <span>{assignedCount} of {slots.length} slots assigned</span>
        {assignedCount === slots.length && (
          <span className="text-green-400 font-semibold">✓ All slots assigned</span>
        )}
      </div>

      {/* Progress bar */}
      <div className="w-full bg-border rounded-full h-1.5 mb-4">
        <div
          className="bg-gold h-1.5 rounded-full transition-all"
          style={{ width: `${(assignedCount / slots.length) * 100}%` }}
        />
      </div>

      {/* Slot assignment rows */}
      <div className="space-y-2">
        {slots.map(slot => {
          const selectedMatchId = assignments[slot.id];
          const selectedFixture = fixtures.find(f => f.id === selectedMatchId);

          return (
            <div
              key={slot.id}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                selectedMatchId
                  ? 'border-green-800 bg-green-900/10'
                  : 'border-border bg-navy'
              }`}
            >
              {/* Slot position badge */}
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                selectedMatchId ? 'bg-green-700 text-white' : 'bg-border text-slate-400'
              }`}>
                {slot.position}
              </div>

              {/* Fixture dropdown */}
              <select
                value={selectedMatchId || ''}
                onChange={e => handleAssign(slot.id, e.target.value || null)}
                className="flex-1 bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold transition-colors"
              >
                <option value="">— Select fixture for slot {slot.position} —</option>
                {fixtures.map(f => {
                  const isUsedElsewhere = usedMatchIds.has(f.id) && assignments[slot.id] !== f.id;
                  const label = `${f.home_label || 'TBD'} vs ${f.away_label || 'TBD'}${
                    f.kickoff_at ? ' · ' + new Date(f.kickoff_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
                  }`;
                  return (
                    <option
                      key={f.id}
                      value={f.id}
                      disabled={isUsedElsewhere}
                    >
                      {isUsedElsewhere ? `⚠ ${label} (already assigned)` : label}
                    </option>
                  );
                })}
              </select>

              {/* Clear button */}
              {selectedMatchId && (
                <button
                  onClick={() => handleAssign(slot.id, null)}
                  className="text-slate-500 hover:text-red-400 text-xs px-2 py-1 rounded transition-colors flex-shrink-0"
                  title="Clear assignment"
                >
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Fixture reference list */}
      <div className="mt-4 bg-navy border border-border rounded-lg p-4">
        <p className="text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wide">
          Available Fixtures ({fixtures.length})
        </p>
        <div className="space-y-1.5">
          {fixtures.map(f => (
            <div key={f.id} className={`flex items-center justify-between text-xs rounded px-2 py-1 ${
              usedMatchIds.has(f.id) ? 'text-green-400' : 'text-slate-400'
            }`}>
              <span>{f.home_label || 'TBD'} vs {f.away_label || 'TBD'}</span>
              <div className="flex items-center gap-2">
                {f.kickoff_at && (
                  <span className="text-slate-500">
                    {new Date(f.kickoff_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                )}
                {usedMatchIds.has(f.id)
                  ? <span className="text-green-500">✓ assigned</span>
                  : <span className="text-slate-600">unassigned</span>
                }
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Save button */}
      <button
        onClick={handleSave}
        disabled={saving || !assignedCount}
        className="w-full bg-gold hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold py-2.5 rounded-lg text-sm transition-colors mt-2"
      >
        {saving ? 'Saving...' : `Save ${assignedCount} Bracket Assignment${assignedCount !== 1 ? 's' : ''}`}
      </button>

    </div>
  );
}

// ── Wizard Step Wrapper ───────────────────────────────────────
function WizardStep({ number, title, done, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className={`bg-card border rounded-xl overflow-hidden transition-colors ${
      done ? 'border-green-800' : 'border-border'
    }`}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
            done ? 'bg-live text-white' : 'bg-border text-slate-400'
          }`}>
            {done ? '✓' : number}
          </span>
          <span className="text-white font-medium">{title}</span>
        </div>
        <span className="text-slate-500 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </div>
  );
}

// ── Action Button ─────────────────────────────────────────────
function ActionButton({ onClick, loading, label, variant = 'primary' }) {
  const styles = variant === 'primary'
    ? 'bg-gold hover:bg-yellow-400 text-black'
    : 'bg-border hover:bg-slate-600 text-white';
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`${styles} disabled:opacity-50 font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors`}
    >
      {loading ? 'Working...' : label}
    </button>
  );
}

// ── Status Badge ──────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    active:    'bg-live/20 text-live',
    setup:     'bg-yellow-900/40 text-yellow-400',
    completed: 'bg-slate-700 text-slate-400',
    reset:     'bg-red-900/40 text-red-400',
  };
  return (
    <span className={`text-sm px-3 py-1 rounded-full ${map[status] || 'bg-slate-700 text-slate-400'}`}>
      {status}
    </span>
  );
}

// ── Customize Step ────────────────────────────────────────────
function CustomizeStep({ tournament, onSave, working }) {
  const [form, setForm]       = useState({
    logo_url:   tournament.logo_url   || '',
    trophy_url: tournament.trophy_url || '',
    final_city: tournament.final_city || '',
    final_date: tournament.final_date || '',
  });
  const [uploading, setUploading] = useState('');
  const logoRef   = useRef(null);
  const trophyRef = useRef(null);

  async function handleFileUpload(file, field) {
    if (!file) return;
    setUploading(field);
    try {
      const { uploadAvatar } = await import('../../services/supabase');
      const url = await uploadAvatar(file, `tournament-${field}-${tournament.id}`);
      setForm(prev => ({ ...prev, [field]: url }));
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading('');
    }
  }

  return (
    <div className="space-y-5">

      {/* Competition Logo */}
      <div>
        <label className="text-slate-400 text-sm block mb-1.5">Competition Logo</label>
        <div className="flex items-center gap-3">
          {form.logo_url ? (
            <img
              src={form.logo_url}
              alt="logo"
              className="w-12 h-12 object-contain rounded-lg border border-border flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-lg border border-dashed border-border flex items-center justify-center text-slate-600 flex-shrink-0">
              🏆
            </div>
          )}
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={form.logo_url}
              onChange={e => setForm({ ...form, logo_url: e.target.value })}
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
              placeholder="Paste image URL or upload"
            />
            <button
              type="button"
              onClick={() => logoRef.current?.click()}
              disabled={uploading === 'logo_url'}
              className="text-xs bg-border hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-lg transition-colors"
            >
              {uploading === 'logo_url' ? 'Uploading...' : '📁 Upload Logo'}
            </button>
            <input
              ref={logoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => handleFileUpload(e.target.files[0], 'logo_url')}
            />
          </div>
        </div>
      </div>

      {/* Trophy Image */}
      <div>
        <label className="text-slate-400 text-sm block mb-1.5">Trophy Image</label>
        <div className="flex items-center gap-3">
          {form.trophy_url ? (
            <img
              src={form.trophy_url}
              alt="trophy"
              className="w-12 h-12 object-contain rounded-lg border border-border flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-lg border border-dashed border-border flex items-center justify-center text-slate-600 flex-shrink-0">
              🥇
            </div>
          )}
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={form.trophy_url}
              onChange={e => setForm({ ...form, trophy_url: e.target.value })}
              className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
              placeholder="Paste image URL or upload"
            />
            <button
              type="button"
              onClick={() => trophyRef.current?.click()}
              disabled={uploading === 'trophy_url'}
              className="text-xs bg-border hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-lg transition-colors"
            >
              {uploading === 'trophy_url' ? 'Uploading...' : '📁 Upload Trophy'}
            </button>
            <input
              ref={trophyRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => handleFileUpload(e.target.files[0], 'trophy_url')}
            />
          </div>
        </div>
      </div>

      {/* Final City + Date */}
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="text-slate-400 text-sm block mb-1.5">Final City / Venue</label>
          <input
            type="text"
            value={form.final_city}
            onChange={e => setForm({ ...form, final_city: e.target.value })}
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
            placeholder="e.g. New York"
          />
        </div>
        <div>
          <label className="text-slate-400 text-sm block mb-1.5">Final Date</label>
          <input
            type="date"
            value={form.final_date}
            onChange={e => setForm({ ...form, final_date: e.target.value })}
            className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold"
          />
        </div>
      </div>

      {/* Preview */}
      {(form.logo_url || form.trophy_url || form.final_city) && (
        <div className="bg-navy rounded-lg p-3 border border-border flex items-center gap-4 flex-wrap">
          <span className="text-slate-500 text-xs">Preview:</span>
          {form.logo_url && (
            <img src={form.logo_url} alt="logo" className="w-8 h-8 object-contain" />
          )}
          {form.trophy_url && (
            <img src={form.trophy_url} alt="trophy" className="w-8 h-8 object-contain" />
          )}
          {form.final_city && (
            <span className="text-slate-300 text-sm">📍 {form.final_city}</span>
          )}
          {form.final_date && (
            <span className="text-slate-300 text-sm">
              📅 {new Date(form.final_date).toLocaleDateString('en-US', {
                month: 'long', day: 'numeric', year: 'numeric'
              })}
            </span>
          )}
        </div>
      )}

      <ActionButton
        onClick={() => onSave(form)}
        loading={working}
        label="Save Customization"
      />
    </div>
  );
}
