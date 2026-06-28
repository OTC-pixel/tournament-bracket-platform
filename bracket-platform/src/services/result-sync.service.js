// src/services/result-sync.service.js
// Pulls latest scores from external APIs — NEVER advances teams automatically
// Winner advancement only happens after explicit admin confirmation
import supabase from '../config/supabase.js';

const FOOTBALL_DATA_BASE = 'https://api.football-data.org/v4';
const WORLDCUP2026_BASE  = 'https://worldcup2026api.com/api';

// ── Main sync entry point ─────────────────────────────────────
export async function syncResults() {
  console.log(`[ResultSync] Starting at ${new Date().toISOString()}`);

  const { data: tournaments, error } = await supabase
    .from('tournaments')
    .select('id, name, data_source, external_id')
    .eq('status', 'active');

  if (error || !tournaments?.length) {
    console.log('[ResultSync] No active tournaments found');
    return;
  }

  for (const tournament of tournaments) {
    try {
      await syncTournamentResults(tournament);
    } catch (err) {
      console.error(`[ResultSync] Failed for ${tournament.name}:`, err.message);
    }
  }

  console.log('[ResultSync] Complete');
}

// ── Sync results for one tournament ──────────────────────────
async function syncTournamentResults(tournament) {
  let results = [];

  switch (tournament.data_source) {
    case 'football-data':
      results = await fetchFootballDataResults(tournament.external_id);
      break;
    case 'worldcup2026':
      results = await fetchWorldCup2026Results();
      break;
    case 'manual':
      return;
    default:
      return;
  }

  if (!results.length) return;

  let updatedCount = 0;

  for (const result of results) {
    const updated = await updateMatchResult(result, tournament.id);
    if (updated) updatedCount++;
  }

  console.log(`[ResultSync] ${tournament.name}: ${updatedCount} results updated`);
}

// ── Update a single match result in DB ───────────────────────
async function updateMatchResult(result, tournamentId) {
  // Find match by external_id
  const { data: match } = await supabase
    .from('matches')
    .select('id, status, winner_team_id, home_score, away_score')
    .eq('tournament_id', tournamentId)
    .eq('external_id', String(result.external_id))
    .single();

  if (!match) return false;

  // Skip if admin has already confirmed a winner — don't overwrite
  if (match.winner_team_id) return false;

  const updateData = {
    status:          normalizeStatus(result.status),
    home_score:      result.home_score      ?? match.home_score,
    away_score:      result.away_score      ?? match.away_score,
    home_score_et:   result.home_score_et   ?? null,
    away_score_et:   result.away_score_et   ?? null,
    home_score_pen:  result.home_score_pen  ?? null,
    away_score_pen:  result.away_score_pen  ?? null,
    last_synced_at:  new Date().toISOString(),
  };

  const { error } = await supabase
    .from('matches')
    .update(updateData)
    .eq('id', match.id);

  if (error) {
    console.error('[ResultSync] Update error:', error.message);
    return false;
  }

  // If match just finished, fire a MATCH_RESULT event for the carousel
  if (updateData.status === 'finished' && match.status !== 'finished') {
    await fireMatchResultEvent(match.id, tournamentId, result);
  }

  return true;
}

// ── Fire carousel event when match finishes ───────────────────
async function fireMatchResultEvent(matchId, tournamentId, result) {
  // Get full match details for event payload
  const { data: match } = await supabase
    .from('matches')
    .select(`
      id, stage, home_score, away_score, home_team_id, away_team_id,
      home_team:home_team_id (
        id, name, logo_url,
        team_owners (
          user_id,
          users (
            username,
            photo_url
          )
        )
      ),
      away_team:away_team_id (
        id, name, logo_url,
        team_owners (
          user_id,
          users (
            username,
            photo_url
          )
        )
      )
    `)
    .eq('id', matchId)
    .single();

  if (!match) return;

  const homeOwners = match.home_team?.team_owners?.map(o => ({
    name:  o.users?.username,
    photo: o.users?.photo_url || null,
  })) || [];

  const awayOwners = match.away_team?.team_owners?.map(o => ({
    name:  o.users?.username,
    photo: o.users?.photo_url || null,
  })) || [];

  await supabase.from('events').insert({
    tournament_id: tournamentId,
    event_type:    'MATCH_RESULT',
    match_id:      matchId,
    payload: {
      home_team:      match.home_team?.name,
      away_team:      match.away_team?.name,
      home_logo:      match.home_team?.logo_url || null,
      away_logo:      match.away_team?.logo_url || null,
      home_owners:    homeOwners,
      away_owners:    awayOwners,
      home_score:     match.home_score,
      away_score:     match.away_score,
      home_score_et:  result.home_score_et  || null,
      away_score_et:  result.away_score_et  || null,
      home_score_pen: result.home_score_pen || null,
      away_score_pen: result.away_score_pen || null,
      stage:          match.stage,
    },
    display_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });
}

// ── football-data.org result fetch ───────────────────────────
async function fetchFootballDataResults(competitionCode) {
  const res = await fetch(
    `${FOOTBALL_DATA_BASE}/competitions/${competitionCode}/matches?status=FINISHED`,
    { headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY } }
  );

  if (!res.ok) return [];
  const json = await res.json();

  return (json.matches || []).map(m => ({
    external_id:     String(m.id),
    status:          m.status,
    home_score:      m.score?.fullTime?.home      ?? null,
    away_score:      m.score?.fullTime?.away      ?? null,
    home_score_et:   m.score?.extraTime?.home     ?? null,
    away_score_et:   m.score?.extraTime?.away     ?? null,
    home_score_pen:  m.score?.penalties?.home     ?? null,
    away_score_pen:  m.score?.penalties?.away     ?? null,
  }));
}

// ── worldcup2026 result fetch ─────────────────────────────────
async function fetchWorldCup2026Results() {
  const res = await fetch(`${WORLDCUP2026_BASE}/matches?type=knockout`);
  if (!res.ok) return [];
  const json = await res.json();
  const matches = json.data || json.matches || json;

  return matches
    .filter(m => m.status === 'completed' || m.status === 'finished' || m.status === 'FT')
    .map(m => ({
      external_id:     String(m.id),
      status:          m.status,
      home_score:      m.home_score      ?? m.home_result      ?? null,
      away_score:      m.away_score      ?? m.away_result      ?? null,
      home_score_et:   m.home_score_et   ?? null,
      away_score_et:   m.away_score_et   ?? null,
      home_score_pen:  m.home_penalties  ?? null,
      away_score_pen:  m.away_penalties  ?? null,
    }));
}

// ── Status normalizer ─────────────────────────────────────────
function normalizeStatus(status) {
  if (!status) return 'scheduled';
  const s = status.toUpperCase();
  if (['SCHEDULED', 'TIMED'].includes(s))                                    return 'scheduled';
  if (['IN_PLAY', 'LIVE', '1H', '2H', 'HT', 'ET', 'BT', 'P'].includes(s)) return 'live';
  if (['FINISHED', 'FT', 'AET', 'PEN', 'COMPLETED'].includes(s))            return 'finished';
  if (['POSTPONED'].includes(s))                                             return 'postponed';
  if (['CANCELLED', 'SUSPENDED'].includes(s))                               return 'cancelled';
  return 'scheduled';
}