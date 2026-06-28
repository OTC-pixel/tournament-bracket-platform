// src/routes/match.routes.js
import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware.js';
import supabase from '../config/supabase.js';
import { advanceWinner } from '../services/bracket.service.js';

const router = Router();

// ── POST /api/matches/:id/confirm-winner ──────────────────────
router.post('/:id/confirm-winner', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { winner_team_id } = req.body;
    if (!winner_team_id) {
      return res.status(400).json({ error: 'winner_team_id is required' });
    }

    // Get match details
    const { data: match, error } = await supabase
      .from('matches')
      .update({
        winner_team_id,
        confirmed_by: req.admin.id,
        confirmed_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*, home_team:home_team_id(id,name), away_team:away_team_id(id,name), tournament_id')
      .single();

    if (error || !match) return res.status(404).json({ error: 'Match not found' });

    // Advance winner in bracket
    await advanceWinner(req.params.id, winner_team_id, req.admin.id);

    // Eliminate loser
    const loserTeamId = winner_team_id === match.home_team_id
      ? match.away_team_id : match.home_team_id;

    if (loserTeamId) {
      await supabase.from('teams').update({ is_eliminated: true }).eq('id', loserTeamId);
    }

    // Get winner team with logo
    const { data: winnerTeam } = await supabase
      .from('teams')
      .select('id, name, logo_url')
      .eq('id', winner_team_id)
      .single();

    const { data: loserTeam } = await supabase
      .from('teams')
      .select('id, name, logo_url')
      .eq('id', loserTeamId)
      .single();

    // Fire events for participants - using users:user_id join
    const { data: winners } = await supabase
      .from('team_owners')
      .select(`
        user_id,
        users:user_id (
          username,
          photo_url
        )
      `)
      .eq('team_id', winner_team_id);

    const { data: losers } = await supabase
      .from('team_owners')
      .select(`
        user_id,
        users:user_id (
          username,
          photo_url
        )
      `)
      .eq('team_id', loserTeamId);

    for (const w of winners || []) {
      await supabase.from('events').insert({
        tournament_id: match.tournament_id,
        event_type:    'PARTICIPANT_QUALIFIED',
        user_id:       w.user_id,
        team_id:       winner_team_id,
        match_id:      match.id,
        payload: {
          participant_name:  w.users?.username,
          participant_photo: w.users?.photo_url || null,
          team_name:         winnerTeam?.name,
          team_logo:         winnerTeam?.logo_url || null,
          stage:             match.stage,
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
          participant_name:  l.users?.username,
          participant_photo: l.users?.photo_url || null,
          team_name:         loserTeam?.name,
          team_logo:         loserTeam?.logo_url || null,
          stage:             match.stage,
        },
        display_until: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      });
    }

    res.json({ message: 'Winner confirmed and bracket updated', match });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;