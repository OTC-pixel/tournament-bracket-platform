// src/routes/sync.routes.js
// Admin endpoints to manually trigger syncs and check status
import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware.js';
import { triggerFixtureSync, triggerResultSync } from '../services/scheduler.service.js';
import supabase from '../config/supabase.js';

const router = Router();

// ── POST /api/sync/fixtures ────────────────────────────────────
// Admin — manually trigger fixture sync
router.post('/fixtures', requireAuth, requireAdmin, async (req, res) => {
  try {
    await triggerFixtureSync();
    res.json({ message: 'Fixture sync completed successfully' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── POST /api/sync/results ─────────────────────────────────────
// Admin — manually trigger result sync
router.post('/results', requireAuth, requireAdmin, async (req, res) => {
  try {
    await triggerResultSync();
    res.json({ message: 'Result sync completed successfully' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── GET /api/sync/status ───────────────────────────────────────
// Admin — see last sync times per tournament
router.get('/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('matches')
      .select('tournament_id, last_synced_at')
      .not('last_synced_at', 'is', null)
      .order('last_synced_at', { ascending: false });

    if (error) throw new Error(error.message);

    // Get the latest sync time per tournament
    const byTournament = {};
    for (const row of data) {
      if (!byTournament[row.tournament_id]) {
        byTournament[row.tournament_id] = row.last_synced_at;
      }
    }

    res.json({ last_synced: byTournament });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/sync/live-matches ────────────────────────────────
// Admin — all currently live matches across tournaments
router.get('/live-matches', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id, stage, kickoff_at, status,
        home_score, away_score,
        home_score_et, away_score_et,
        home_score_pen, away_score_pen,
        last_synced_at,
        home_team:home_team_id (name, short_code, logo_url),
        away_team:away_team_id (name, short_code, logo_url),
        tournament:tournament_id (name, year)
      `)
      .eq('status', 'live')
      .order('kickoff_at');

    if (error) throw new Error(error.message);
    res.json({ live_matches: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/sync/finished-unconfirmed ────────────────────────
// Admin — matches finished but winner not yet confirmed
// These are the matches waiting for admin to confirm a winner
router.get('/finished-unconfirmed', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('matches')
      .select(`
        id, stage, kickoff_at,
        home_score, away_score,
        home_score_et, away_score_et,
        home_score_pen, away_score_pen,
        home_team:home_team_id (id, name, short_code, logo_url),
        away_team:away_team_id (id, name, short_code, logo_url),
        tournament:tournament_id (id, name, year)
      `)
      .eq('status', 'finished')
      .is('winner_team_id', null)
      .order('kickoff_at');

    if (error) throw new Error(error.message);
    res.json({
      count:   data.length,
      matches: data,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
