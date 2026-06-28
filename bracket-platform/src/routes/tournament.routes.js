// src/routes/tournament.routes.js
import supabase from '../config/supabase.js';
import { Router } from 'express';
import { requireAuth, requireAdmin, requireSuperAdmin } from '../middleware/auth.middleware.js';
import {
  createTournament,
  setTournamentStage,
  setDataSource,
  importTeams,
  generateBracket,
  getAllTournaments,
  getTournament,
  resetTournament,
} from '../services/tournament.service.js';
import { getBracket } from '../services/bracket.service.js';
import { COMPETITION_CODES } from '../services/team-import.service.js';

const router = Router();

// ── GET /api/tournaments ───────────────────────────────────────
// Public — list all tournaments
router.get('/', async (req, res) => {
  try {
    const tournaments = await getAllTournaments();
    res.json({ tournaments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/tournaments/competition-codes ─────────────────────
// Public — helper list of football-data.org codes
router.get('/competition-codes', (req, res) => {
  res.json({ codes: COMPETITION_CODES });
});

// ── GET /api/tournaments/:id ───────────────────────────────────
// Public — get single tournament with teams and venues
router.get('/:id', async (req, res) => {
  try {
    const tournament = await getTournament(req.params.id);
    res.json({ tournament });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// ── GET /api/tournaments/:id/bracket ──────────────────────────
// Public — get full bracket grouped by stage
router.get('/:id/bracket', async (req, res) => {
  try {
    const bracket = await getBracket(req.params.id);
    res.json({ bracket });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════════════════════════════════
// WIZARD STEPS — Admin protected
// ════════════════════════════════════════════════════════════

// ── STEP 1: POST /api/tournaments ─────────────────────────────
// Create tournament with basic info
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, year, tournament_type, logo_url, banner_url } = req.body;

    if (!name || !year || !tournament_type) {
      return res.status(400).json({
        error: 'name, year and tournament_type are required',
      });
    }

    if (!['national', 'club'].includes(tournament_type)) {
      return res.status(400).json({
        error: 'tournament_type must be "national" or "club"',
      });
    }

    const tournament = await createTournament(
      { name, year, tournament_type, logo_url, banner_url },
      req.admin.id
    );

    res.status(201).json({
      message: 'Step 1 complete — tournament created',
      tournament,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── STEP 2: PATCH /api/tournaments/:id/stage ──────────────────
// Set the knockout starting stage
router.patch('/:id/stage', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { starting_stage } = req.body;

    if (!starting_stage) {
      return res.status(400).json({ error: 'starting_stage is required' });
    }

    const tournament = await setTournamentStage(req.params.id, { starting_stage });

    res.json({
      message: 'Step 2 complete — starting stage set',
      tournament,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── STEP 3: PATCH /api/tournaments/:id/source ─────────────────
// Configure data source and API external ID
router.patch('/:id/source', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { data_source, external_id, bbc_tournament_slug } = req.body;

    if (!data_source) {
      return res.status(400).json({ error: 'data_source is required' });
    }

    const tournament = await setDataSource(req.params.id, {
      data_source,
      external_id,
      bbc_tournament_slug,
    });

    res.json({
      message: 'Step 3 complete — data source configured',
      tournament,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── STEP 4: POST /api/tournaments/:id/import-teams ────────────
// Pull teams from configured API source
router.post('/:id/import-teams', requireAuth, requireAdmin, async (req, res) => {
  try {
    const teams = await importTeams(req.params.id);

    res.json({
      message: `Step 4 complete — ${teams.length} teams imported`,
      teams,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── STEP 5: POST /api/tournaments/:id/generate-bracket ────────
// Generate bracket slots and activate tournament
router.post('/:id/generate-bracket', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await generateBracket(req.params.id);

    res.json({
      message:      'Step 5 complete — bracket generated, tournament is now active',
      slot_count:   result.slots.length,
      slots_sample: result.slots.slice(0, 3), // preview first 3 slots
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── DELETE /api/tournaments/:id/reset ─────────────────────────
// Super admin only — reset tournament for reuse
router.delete('/:id/reset', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const result = await resetTournament(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── POST /api/matches/:id/confirm-winner ──────────────────────
// Admin — confirm match winner and advance in bracket
router.post('/:id/confirm-winner', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { winner_team_id } = req.body;
    if (!winner_team_id) {
      return res.status(400).json({ error: 'winner_team_id is required' });
    }

    // Update match with confirmed winner
    const { data: match, error } = await supabase
      .from('matches')
      .update({
        winner_team_id,
        confirmed_by: req.admin.id,
        confirmed_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*, home_team:home_team_id(name), away_team:away_team_id(name), tournament_id')
      .single();

    if (error || !match) return res.status(404).json({ error: 'Match not found' });

    // Advance winner in bracket
    const { advanceWinner } = await import('../services/bracket.service.js');
    await advanceWinner(req.params.id, winner_team_id, req.admin.id);

    // Get winner team name for events
    const loserTeamId = winner_team_id === match.home_team_id
      ? match.away_team_id
      : match.home_team_id;

    // Fire PARTICIPANT_QUALIFIED and PARTICIPANT_ELIMINATED events
    const { data: winners } = await supabase
      .from('team_owners')
      .select('user_id, user:user_id(username)')
      .eq('team_id', winner_team_id);

    const { data: losers } = await supabase
      .from('team_owners')
      .select('user_id, user:user_id(username)')
      .eq('team_id', loserTeamId);

    for (const w of winners || []) {
      await supabase.from('events').insert({
        tournament_id: match.tournament_id,
        event_type:    'PARTICIPANT_QUALIFIED',
        user_id:       w.user_id,
        team_id:       winner_team_id,
        match_id:      match.id,
        payload: {
          participant_name: w.user?.username,
          stage:            match.stage,
        },
        display_until: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      });
    }

    for (const l of losers || []) {
      await supabase.from('events').insert({
        tournament_id: match.tournament_id,
        event_type:    'PARTICIPANT_ELIMINATED',
        user_id:       l.user_id,
        team_id:       loserTeamId,
        match_id:      match.id,
        payload: {
          participant_name: l.user?.username,
          stage:            match.stage,
        },
        display_until: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      });
    }

    // Mark loser as eliminated
    if (loserTeamId) {
      await supabase.from('teams').update({ is_eliminated: true }).eq('id', loserTeamId);
    }

    res.json({ message: 'Winner confirmed and bracket updated', match });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/tournaments/:tournament_id/events ─────────────────
router.get('/:tournament_id/events', async (req, res) => {
  try {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('tournament_id', req.params.tournament_id)
      .or(`display_until.is.null,display_until.gte.${now}`)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw new Error(error.message);
    res.json({ events: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH /api/tournaments/:id/customize ──────────────────────
// Admin — update trophy image, logo, final city
router.patch('/:id/customize', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { logo_url, banner_url, trophy_url, final_city, final_date } = req.body;

    const { data, error } = await supabase
      .from('tournaments')
      .update({
        ...(logo_url    !== undefined && { logo_url }),
        ...(banner_url  !== undefined && { banner_url }),
        ...(trophy_url  !== undefined && { trophy_url }),
        ...(final_city  !== undefined && { final_city }),
        ...(final_date  !== undefined && { final_date }),
      })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error || !data) throw new Error('Tournament not found');
    res.json({ message: 'Tournament updated', tournament: data });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── GET /api/tournaments/:id/bracket-slots ─────────────────────
// Admin — fetch first-round slots and all synced fixtures for assignment
router.get('/:id/bracket-slots', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { data: tournament, error: tError } = await supabase
      .from('tournaments')
      .select('id, name, starting_stage')
      .eq('id', req.params.id)
      .single();

    if (tError || !tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    if (!tournament.starting_stage) {
      return res.status(400).json({ error: 'Tournament has no starting stage set' });
    }

    // All first-round bracket slots ordered by position
    const { data: slots, error: sError } = await supabase
      .from('bracket_slots')
      .select('id, position, match_id, home_team_id, away_team_id, home_label, away_label')
      .eq('tournament_id', req.params.id)
      .eq('stage', tournament.starting_stage)
      .order('position');

    if (sError) throw new Error(sError.message);

    // All synced fixtures for this stage from matches table
    const { data: fixtures, error: fError } = await supabase
      .from('matches')
      .select('id, external_id, home_label, away_label, kickoff_at, status, home_team_id, away_team_id')
      .eq('tournament_id', req.params.id)
      .eq('stage', tournament.starting_stage)
      .order('kickoff_at');

    if (fError) throw new Error(fError.message);

    res.json({
      starting_stage: tournament.starting_stage,
      slots,
      fixtures,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/tournaments/:id/bracket-slots ────────────────────
// Admin — assign fixtures to bracket slot positions manually
// Body: { assignments: [{ slot_id, match_id }] }
router.post('/:id/bracket-slots', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { assignments } = req.body;

    if (!Array.isArray(assignments) || !assignments.length) {
      return res.status(400).json({ error: 'assignments array is required' });
    }

    const errors = [];
    const updated = [];

    for (const { slot_id, match_id } of assignments) {
      if (!slot_id || !match_id) {
        errors.push(`Invalid entry: slot_id and match_id are both required`);
        continue;
      }

      // Fetch the match to get team + label data
      const { data: match, error: mError } = await supabase
        .from('matches')
        .select('id, home_team_id, away_team_id, home_label, away_label')
        .eq('id', match_id)
        .eq('tournament_id', req.params.id) // safety: match must belong to this tournament
        .single();

      if (mError || !match) {
        errors.push(`Match ${match_id} not found in this tournament`);
        continue;
      }

      // Safety: slot must also belong to this tournament
      const { error: uError } = await supabase
        .from('bracket_slots')
        .update({
          match_id:     match.id,
          home_team_id: match.home_team_id,
          away_team_id: match.away_team_id,
          home_label:   match.home_label,
          away_label:   match.away_label,
        })
        .eq('id', slot_id)
        .eq('tournament_id', req.params.id);

      if (uError) {
        errors.push(`Slot ${slot_id}: ${uError.message}`);
      } else {
        updated.push(slot_id);
      }
    }

    if (errors.length && !updated.length) {
      return res.status(400).json({ error: 'All assignments failed', errors });
    }

    res.json({
      message: `${updated.length} slot(s) assigned successfully`,
      updated_slots: updated,
      ...(errors.length && { warnings: errors }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
