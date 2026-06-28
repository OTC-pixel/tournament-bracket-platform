// src/services/bracket.service.js
import supabase from '../config/supabase.js';
import { STAGE_ORDER } from './tournament.service.js';

// How many matches per round
const ROUND_MATCH_COUNT = {
  ROUND_OF_64:    32,
  ROUND_OF_32:    16,
  ROUND_OF_16:    8,
  QUARTER_FINALS: 4,
  SEMI_FINALS:    2,
  FINAL:          1,
};

// ── Main bracket generator ────────────────────────────────────
export async function generateBracketSlots(tournament) {
  const { id: tournamentId, starting_stage } = tournament;

  // Get all rounds from starting stage to final
  const startIndex = STAGE_ORDER.indexOf(starting_stage);
  const rounds     = STAGE_ORDER.slice(startIndex); // e.g. ['ROUND_OF_16', 'QUARTER_FINALS', 'SEMI_FINALS', 'FINAL']

  // Delete any existing slots for this tournament (clean regenerate)
  await supabase.from('bracket_slots').delete().eq('tournament_id', tournamentId);

  // Build all slots round by round
  const allSlots    = [];
  const slotsByRound = {};

  for (const stage of rounds) {
    const count = ROUND_MATCH_COUNT[stage];
    slotsByRound[stage] = [];

    for (let position = 1; position <= count; position++) {
      const slot = {
        tournament_id:  tournamentId,
        stage,
        position,
        match_id:       null,
        next_slot_id:   null,   // linked after insertion
        next_slot_side: null,
        home_team_id:   null,
        away_team_id:   null,
        home_label:     '??',
        away_label:     '??',
        winner_team_id: null,
      };
      allSlots.push(slot);
      slotsByRound[stage].push(slot);
    }
  }

  // Insert all slots to get their UUIDs back
  const { data: insertedSlots, error } = await supabase
    .from('bracket_slots')
    .insert(allSlots)
    .select();

  if (error) throw new Error('Failed to generate bracket slots: ' + error.message);

  // Rebuild slotsByRound with real DB records (now have UUIDs)
  const dbSlotsByRound = {};
  for (const stage of rounds) {
    dbSlotsByRound[stage] = insertedSlots
      .filter(s => s.stage === stage)
      .sort((a, b) => a.position - b.position);
  }

  // Link each slot to its next slot
  // Slot 1 and 2 in round N → winner goes to slot 1 in round N+1
  // Slot 3 and 4             → winner goes to slot 2 in round N+1, etc.
  const updates = [];

  for (let r = 0; r < rounds.length - 1; r++) {
    const currentRound = rounds[r];
    const nextRound    = rounds[r + 1];
    const currentSlots = dbSlotsByRound[currentRound];
    const nextSlots    = dbSlotsByRound[nextRound];

    for (let i = 0; i < currentSlots.length; i++) {
      const nextSlotIndex = Math.floor(i / 2);
      const side          = i % 2 === 0 ? 'home' : 'away';

      updates.push({
        id:             currentSlots[i].id,
        next_slot_id:   nextSlots[nextSlotIndex].id,
        next_slot_side: side,
      });
    }
  }

  // Apply next_slot_id links
  for (const update of updates) {
    await supabase
      .from('bracket_slots')
      .update({
        next_slot_id:   update.next_slot_id,
        next_slot_side: update.next_slot_side,
      })
      .eq('id', update.id);
  }

  // Return final bracket structure
  const { data: finalSlots } = await supabase
    .from('bracket_slots')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('stage')
    .order('position');

  return finalSlots;
}

// ── Advance winner to next slot ───────────────────────────────
// Called after admin confirms a match winner
export async function advanceWinner(matchId, winnerTeamId, adminId) {
  // Get the bracket slot for this match
  const { data: slot, error: slotError } = await supabase
    .from('bracket_slots')
    .select('*, next_slot:next_slot_id(*)')
    .eq('match_id', matchId)
    .single();

  if (slotError || !slot) throw new Error('Bracket slot not found for this match');

  // Update current slot with winner
  await supabase
    .from('bracket_slots')
    .update({ winner_team_id: winnerTeamId })
    .eq('id', slot.id);

  // Place winner into next slot if it exists
  if (slot.next_slot_id && slot.next_slot_side) {
    const field = slot.next_slot_side === 'home' ? 'home_team_id' : 'away_team_id';
    const label = slot.next_slot_side === 'home' ? 'home_label'   : 'away_label';

    // Get winner team name for the label
    const { data: team } = await supabase
      .from('teams')
      .select('name')
      .eq('id', winnerTeamId)
      .single();

    await supabase
      .from('bracket_slots')
      .update({
        [field]: winnerTeamId,
        [label]: team?.name || 'TBD',
      })
      .eq('id', slot.next_slot_id);
  }

  return slot;
}

export async function getBracket(tournamentId) {
  const { data, error } = await supabase
  .from('bracket_slots')
  .select(`
    *,
    home_team:home_team_id (
      id, name, short_code, logo_url,
      team_owners (
        id,
        user:user_id (id, username, photo_url)
      )
    ),
    away_team:away_team_id (
      id, name, short_code, logo_url,
      team_owners (
        id,
        user:user_id (id, username, photo_url)
      )
    ),
    winner:winner_team_id (id, name, short_code, logo_url),
    match:match_id (
      id, stage, status, kickoff_at,
      home_score, away_score,
      home_score_et, away_score_et,
      home_score_pen, away_score_pen,
      external_id,
      winner_team_id,
      venue:venue_id (name, city)
    )
  `)
  .eq('tournament_id', tournamentId)
  .order('stage')
  .order('position');

  if (error) throw new Error('Failed to fetch bracket');

  const grouped = {};
  for (const slot of data) {
    if (!grouped[slot.stage]) grouped[slot.stage] = [];
    grouped[slot.stage].push(slot);
  }

  return grouped;
}
