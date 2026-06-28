import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Carousel from '../components/carousel/Carousel';
import Bracket from '../components/bracket/Bracket';
import LoadingSpinner from '../components/shared/LoadingSpinner';

const POLL_INTERVAL = 30000;

export default function Home() {
  const { admin }                     = useAuth();
  const [tournaments, setTournaments] = useState([]);
  const [selectedId, setSelectedId]   = useState('');
  const [bracket, setBracket]         = useState({});
  const [events, setEvents]           = useState([]);
  const [tournament, setTournament]   = useState(null);
  const [loading, setLoading]         = useState(true);
  const intervalRef                   = useRef(null);
  const bracketRef                    = useRef({});   // stable ref — never triggers re-render
  const iframeRef                     = useRef(null); // direct handle to iframe

  useEffect(() => {
    fetchTournaments();
    return () => clearInterval(intervalRef.current);
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    fetchAll();
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(pollUpdate, POLL_INTERVAL);
    return () => clearInterval(intervalRef.current);
  }, [selectedId]);

  async function fetchTournaments() {
    try {
      const res    = await api.get('/tournaments');
      const active = res.data.tournaments.filter(t => t.status === 'active');
      setTournaments(active);
      if (active.length > 0) setSelectedId(active[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // Initial full load — sets all state including bracket (triggers Bracket render once)
  async function fetchAll() {
    if (!selectedId) return;
    try {
      const [b, t, e] = await Promise.all([
        api.get(`/tournaments/${selectedId}/bracket`),
        api.get(`/tournaments/${selectedId}`),
        api.get(`/tournaments/${selectedId}/events`),
      ]);
      const newBracket = b.data.bracket || {};
      bracketRef.current = newBracket;
      setBracket(newBracket);
      setTournament(t.data.tournament);
      setEvents(e.data.events || []);
    } catch (err) {
      console.error(err);
    }
  }

  // Poll update — only updates carousel events and injects bracket data
  // into the existing iframe WITHOUT destroying it (preserves connectors)
  async function pollUpdate() {
    if (!selectedId) return;
    try {
      const [b, t, e] = await Promise.all([
        api.get(`/tournaments/${selectedId}/bracket`),
        api.get(`/tournaments/${selectedId}`),
        api.get(`/tournaments/${selectedId}/events`),
      ]);

      // Update carousel and tournament meta (safe — doesn't affect iframe)
      setTournament(t.data.tournament);
      setEvents(e.data.events || []);

      // Inject updated bracket data directly into the iframe DOM
      // instead of re-rendering the whole component
      const newBracket = b.data.bracket || {};
      bracketRef.current = newBracket;

      const iframe = iframeRef.current;
      if (iframe?.contentWindow) {
        try {
          // Tell the iframe to update itself with new data
          iframe.contentWindow.postMessage(
            { type: 'BRACKET_UPDATE', bracket: newBracket },
            '*'
          );
        } catch {}
      }

      // Only update bracket state if data actually changed
      // (avoids unnecessary re-render of iframe)
      const changed = JSON.stringify(newBracket) !== JSON.stringify(bracketRef.current);
      if (changed) {
        setBracket(newBracket);
      }
    } catch (err) {
      console.error(err);
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-navy flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );

  if (tournaments.length === 0) {
    return (
      <div className="min-h-screen bg-navy flex items-center justify-center">
        <div className="text-center text-slate-500">
          <div className="text-6xl mb-4">⚽</div>
          <p className="text-lg text-white font-semibold">No active tournaments yet</p>
          <p className="text-sm mt-2">Check back soon!</p>
          {admin && (
            <Link
              to="/admin/tournaments"
              className="mt-6 inline-block bg-gold hover:bg-yellow-400 text-black font-bold px-5 py-2 rounded-lg text-sm transition-colors"
            >
              + Create Tournament
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy flex flex-col">

      {/* Tournament selector */}
      {tournaments.length > 1 && (
        <div className="bg-card border-b border-border px-4 py-2 flex items-center gap-3 overflow-x-auto">
          <span className="text-slate-500 text-xs whitespace-nowrap flex-shrink-0">Tournament:</span>
          <div className="flex gap-2">
            {tournaments.map(t => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedId === t.id
                    ? 'bg-gold text-black'
                    : 'bg-border text-slate-300 hover:text-white'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Section A — Carousel */}
      <Carousel events={events} />

      {/* Section B — Bracket heading */}
      {tournament && (
        <div className="text-center px-4 pt-8 pb-2">
          <h1 className="text-white font-black text-2xl md:text-3xl tracking-wide uppercase">
            {tournament.name}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {tournament.year}
            {tournament.final_city && ` · ${tournament.final_city}`}
            {' · Road to the Final'}
          </p>
        </div>
      )}

      {/* Section B — Bracket (iframeRef passed so polling can reach it) */}
      <div className="flex-1">
        <Bracket
          bracket={bracket}
          tournament={tournament}
          iframeRef={iframeRef}
        />
      </div>

      {/* Footer */}
      <div className="border-t border-border py-4 px-6 flex items-center justify-between flex-wrap gap-3">
        <p className="text-slate-600 text-xs">
          ⚽ {tournament?.name} · {tournament?.year}
        </p>
        <div className="flex items-center gap-4">
          <p className="text-slate-700 text-xs">Updates every 30 seconds</p>
          {!admin && (
            <Link
              to="/register"
              className="text-slate-600 hover:text-slate-400 text-xs transition-colors"
            >
              Join the challenge
            </Link>
          )}
          {!admin && (
            <Link
              to="/admin/login"
              className="text-slate-700 hover:text-slate-500 text-xs transition-colors"
            >
              Admin
            </Link>
          )}
        </div>
      </div>

    </div>
  );
}
