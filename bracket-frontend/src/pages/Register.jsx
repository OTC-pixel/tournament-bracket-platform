import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { uploadAvatar } from '../services/supabase';

export default function Register() {
  const [form, setForm]             = useState({ username: '' });
  const [file, setFile]             = useState(null);
  const [preview, setPreview]       = useState('');
  const [uploading, setUploading]   = useState(false);
  const [loading, setLoading]       = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState('');

  // Tournament + team selection
  const [tournaments, setTournaments]         = useState([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [teams, setTeams]                     = useState([]);
  const [selectedTeam, setSelectedTeam]       = useState(null);
  const [teamSearch, setTeamSearch]           = useState('');
  const [loadingTeams, setLoadingTeams]       = useState(false);

  const fileRef = useRef(null);

  // Load active tournaments on mount
  useEffect(() => {
    async function loadTournaments() {
      try {
        const res    = await api.get('/tournaments');
        const active = res.data.tournaments.filter(t => t.status === 'active');
        setTournaments(active);
        if (active.length > 0) setSelectedTournament(active[0].id);
      } catch {}
    }
    loadTournaments();
  }, []);

  // Load teams when tournament changes
  useEffect(() => {
    if (!selectedTournament) return;
    async function loadTeams() {
      setLoadingTeams(true);
      setSelectedTeam(null);
      setTeamSearch('');
      try {
        const res = await api.get(`/tournaments/${selectedTournament}`);
        setTeams(res.data.tournament?.teams || []);
      } catch {
        setTeams([]);
      } finally {
        setLoadingTeams(false);
      }
    }
    loadTeams();
  }, [selectedTournament]);

  function handleFile(e) {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setError('Photo must be under 2MB'); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError('');
  }

  function handleDrop(e) {
    e.preventDefault();
    handleFile({ target: { files: [e.dataTransfer.files[0]] } });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.username.trim()) { setError('Username is required'); return; }
    setLoading(true);
    let photo_url = null;

    try {
      if (file) {
        setUploading(true);
        try {
          photo_url = await uploadAvatar(file, form.username.trim());
        } catch (uploadErr) {
          setError(uploadErr.message);
          return;
        } finally {
          setUploading(false);
        }
      }

      await api.post('/participants', {
        username:            form.username.trim(),
        photo_url,
        preferred_team_id:   selectedTeam?.id   || null,
        preferred_team_name: selectedTeam?.name || null,
      });

      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const filteredTeams = teams.filter(t =>
    t.name.toLowerCase().includes(teamSearch.toLowerCase()) ||
    (t.short_code || '').toLowerCase().includes(teamSearch.toLowerCase())
  );

  if (success) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center">
          <div className="text-6xl mb-4">🎉</div>
          <h1 className="text-white text-2xl font-bold mb-2">You're Registered!</h1>
          <p className="text-slate-400 text-sm mb-2">Your registration is pending admin approval.</p>
          <p className="text-slate-500 text-sm mb-8">
            {selectedTeam
              ? <>You've requested <span className="text-gold font-semibold">{selectedTeam.name}</span>. Admin will confirm your assignment.</>
              : 'Once approved, an admin will assign your team.'}
          </p>
          <div className="bg-card border border-border rounded-xl p-5 mb-6 text-left">
            <div className="flex items-center gap-3">
              {preview ? (
                <img src={preview} alt={form.username} className="w-12 h-12 rounded-full object-cover border border-border" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center text-white font-black text-lg">
                  {form.username[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-white font-semibold">{form.username}</div>
                {selectedTeam && (
                  <div className="flex items-center gap-2 mt-1">
                    {selectedTeam.logo_url && (
                      <img src={selectedTeam.logo_url} alt={selectedTeam.name} className="w-4 h-4 object-contain" />
                    )}
                    <span className="text-gold text-xs font-semibold">{selectedTeam.name}</span>
                  </div>
                )}
                <div className="text-yellow-400 text-xs mt-0.5">⏳ Pending Approval</div>
              </div>
            </div>
          </div>
          <Link to="/" className="bg-gold hover:bg-yellow-400 text-black font-bold px-6 py-2.5 rounded-lg text-sm transition-colors inline-block">
            View Live Bracket →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">⚽</div>
          <h1 className="text-white font-bold text-2xl">Join the Challenge</h1>
          <p className="text-slate-400 text-sm mt-2">
            Register and pick your team to follow through the bracket
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-8">

          {/* How it works */}
          <div className="bg-navy rounded-lg p-4 mb-6">
            <div className="text-slate-400 text-xs font-semibold mb-3 uppercase tracking-wider">How it works</div>
            <div className="space-y-2">
              {[
                { icon: '✍️', text: 'Register with a username' },
                { icon: '⚽', text: 'Pick your preferred team' },
                { icon: '✅', text: 'Admin approves your registration' },
                { icon: '🏆', text: 'Follow your team through the bracket' },
              ].map((step, i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <span>{step.icon}</span>
                  <span className="text-slate-300">{step.text}</span>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-red-900/40 border border-red-700 text-red-300 text-sm px-4 py-3 rounded-lg mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Username */}
            <div>
              <label className="text-slate-400 text-sm block mb-1.5">
                Username <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value })}
                className="w-full bg-navy border border-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-gold transition-colors"
                placeholder="e.g. gaucho_king"
                minLength={2}
                maxLength={50}
                required
              />
              <p className="text-slate-600 text-xs mt-1">This is how you'll appear in the bracket</p>
            </div>

            {/* Photo Upload */}
            <div>
              <label className="text-slate-400 text-sm block mb-1.5">
                Profile Photo <span className="text-slate-600">(optional)</span>
              </label>
              <div
                onClick={() => fileRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={e => e.preventDefault()}
                className="border-2 border-dashed border-border hover:border-gold rounded-lg p-5 text-center cursor-pointer transition-colors group"
              >
                {preview ? (
                  <div className="flex items-center justify-center gap-4">
                    <img src={preview} alt="preview" className="w-16 h-16 rounded-full object-cover border-2 border-gold" />
                    <div className="text-left">
                      <div className="text-white text-sm font-medium">{file?.name}</div>
                      <div className="text-slate-500 text-xs mt-0.5">{(file?.size / 1024).toFixed(0)} KB</div>
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); setFile(null); setPreview(''); }}
                        className="text-red-400 text-xs mt-1 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-3xl mb-2">📷</div>
                    <div className="text-slate-400 text-sm group-hover:text-white transition-colors">
                      Click to upload or drag & drop
                    </div>
                    <div className="text-slate-600 text-xs mt-1">JPG, PNG, WebP — max 2MB</div>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFile}
                className="hidden"
              />
            </div>

            {/* Team Selection */}
            <div>
              <label className="text-slate-400 text-sm block mb-1.5">
                Preferred Team <span className="text-slate-600">(optional)</span>
              </label>

              {tournaments.length === 0 ? (
                <div className="bg-navy border border-border rounded-lg px-4 py-3 text-slate-500 text-sm">
                  No active tournaments yet — you'll be assigned a team later
                </div>
              ) : (
                <>
                  {/* Tournament selector */}
                  {tournaments.length > 1 && (
                    <select
                      value={selectedTournament}
                      onChange={e => setSelectedTournament(e.target.value)}
                      className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold mb-3"
                    >
                      {tournaments.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  )}

                  {/* Team search */}
                  {!loadingTeams && teams.length > 0 && (
                    <input
                      type="text"
                      value={teamSearch}
                      onChange={e => setTeamSearch(e.target.value)}
                      className="w-full bg-navy border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-gold mb-2"
                      placeholder="Search teams..."
                    />
                  )}

                  {/* Selected team display */}
                  {selectedTeam && (
                    <div className="flex items-center gap-3 bg-gold/10 border border-gold/40 rounded-lg px-3 py-2 mb-2">
                      {selectedTeam.logo_url && (
                        <img src={selectedTeam.logo_url} alt={selectedTeam.name} className="w-6 h-6 object-contain" />
                      )}
                      <span className="text-gold font-semibold text-sm flex-1">{selectedTeam.name}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedTeam(null)}
                        className="text-slate-500 hover:text-red-400 text-xs transition-colors"
                      >
                        ✕ Clear
                      </button>
                    </div>
                  )}

                  {/* Team grid */}
                  {loadingTeams ? (
                    <div className="text-slate-500 text-sm text-center py-4">Loading teams...</div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                      {filteredTeams.map(team => (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => setSelectedTeam(
                            selectedTeam?.id === team.id ? null : team
                          )}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                            selectedTeam?.id === team.id
                              ? 'border-gold bg-gold/10 text-gold'
                              : team.is_eliminated
                              ? 'border-border bg-navy opacity-40 cursor-not-allowed text-slate-500'
                              : 'border-border bg-navy hover:border-slate-500 text-slate-300'
                          }`}
                          disabled={team.is_eliminated}
                          title={team.is_eliminated ? 'This team has been eliminated' : ''}
                        >
                          {team.logo_url ? (
                            <img src={team.logo_url} alt={team.name} className="w-5 h-5 object-contain flex-shrink-0" />
                          ) : (
                            <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {(team.short_code || team.name)[0]}
                            </div>
                          )}
                          <span className="text-xs font-medium truncate">
                            {team.short_code || team.name}
                            {team.is_eliminated && ' ❌'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {!loadingTeams && filteredTeams.length === 0 && teamSearch && (
                    <p className="text-slate-500 text-xs text-center py-3">No teams match "{teamSearch}"</p>
                  )}

                  <p className="text-slate-600 text-xs mt-2">
                    Your preference is a request — admin makes the final assignment
                  </p>
                </>
              )}
            </div>

            {/* Live Preview */}
            {form.username && (
              <div className="bg-navy rounded-lg p-3 flex items-center gap-3 border border-border">
                <span className="text-slate-500 text-xs flex-shrink-0">Preview:</span>
                {preview ? (
                  <img src={preview} alt="preview" className="w-8 h-8 rounded-full object-cover border border-border" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    {form.username[0]?.toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-white text-sm font-medium">{form.username}</div>
                  {selectedTeam && (
                    <div className="text-gold text-xs flex items-center gap-1 mt-0.5">
                      {selectedTeam.logo_url && (
                        <img src={selectedTeam.logo_url} alt="" className="w-3 h-3 object-contain" />
                      )}
                      {selectedTeam.name}
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gold hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold py-3 rounded-lg transition-colors text-sm"
            >
              {uploading ? 'Uploading photo...' :
               loading   ? 'Registering...' :
               'Register for the Challenge →'}
            </button>
          </form>
        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Already registered?{' '}
          <Link to="/" className="text-gold hover:underline">View the bracket</Link>
        </p>
      </div>
    </div>
  );
}
