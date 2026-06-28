// src/services/fixture-sync.service.js
// Pulls fixtures and kickoff times from external APIs into the DB
import supabase from '../config/supabase.js';

const FOOTBALL_DATA_BASE = 'https://api.football-data.org/v4';
const WORLDCUP2026_BASE  = 'https://worldcup2026api.com/api';

// ── Main sync entry point ─────────────────────────────────────
export async function syncFixtures() {
  console.log(`[FixtureSync] Starting at ${new Date().toISOString()}`);

  // Get all active tournaments
  const { data: tournaments, error } = await supabase
    .from('tournaments')
    .select('id, name, data_source, external_id, starting_stage')
    .eq('status', 'active');

  if (error || !tournaments?.length) {
    console.log('[FixtureSync] No active tournaments found');
    return;
  }

  for (const tournament of tournaments) {
    try {
      await syncTournamentFixtures(tournament);
    } catch (err) {
      console.error(`[FixtureSync] Failed for ${tournament.name}:`, err.message);
    }
  }

  console.log('[FixtureSync] Complete');
}

// ── Sync fixtures for one tournament ─────────────────────────
async function syncTournamentFixtures(tournament) {
  let fixtures = [];

  switch (tournament.data_source) {
    case 'football-data':
      fixtures = await fetchFootballDataFixtures(tournament.external_id);
      break;
    case 'worldcup2026':
      fixtures = await fetchWorldCup2026Fixtures();
      break;
    case 'manual':
      return; // admin manages manually
    default:
      return;
  }

  if (!fixtures.length) return;

  // Get existing teams for this tournament (to map external_id → our UUID)
  const { data: teams } = await supabase
    .from('teams')
    .select('id, external_id')
    .eq('tournament_id', tournament.id);

  const teamMap = {};
  for (const t of teams || []) teamMap[t.external_id] = t.id;

  // Get existing venues
  const { data: venues } = await supabase
    .from('venues')
    .select('id, external_id')
    .eq('tournament_id', tournament.id);

  const venueMap = {};
  for (const v of venues || []) venueMap[v.external_id] = v.id;

  // Upsert each fixture
  for (const fixture of fixtures) {
    await upsertFixture(fixture, tournament, teamMap, venueMap);
  }

  // First-round slot assignments are handled manually by admin
  // via the bracket assignment panel. See bracket.service.js.

  console.log(`[FixtureSync] ${tournament.name}: ${fixtures.length} fixtures synced`);

  // Generate TODAYS_MATCH events after syncing fixtures
  await generateTodayEvents(tournament.id);
}

// ── Upsert a single fixture ───────────────────────────────────
async function upsertFixture(fixture, tournament, teamMap, venueMap) {
  // Handle venue upsert if present
  let venue_id = null;
  if (fixture.venue?.external_id) {
    if (venueMap[fixture.venue.external_id]) {
      venue_id = venueMap[fixture.venue.external_id];
    } else {
      // Insert new venue
      const { data: newVenue } = await supabase
        .from('venues')
        .insert({
          tournament_id: tournament.id,
          name:          fixture.venue.name,
          city:          fixture.venue.city  || null,
          country:       fixture.venue.country || null,
          external_id:   fixture.venue.external_id,
        })
        .select('id')
        .single();

      if (newVenue) {
        venue_id = newVenue.id;
        venueMap[fixture.venue.external_id] = newVenue.id;
      }
    }
  }

  const home_team_id = fixture.home_external_id ? teamMap[fixture.home_external_id] || null : null;
  const away_team_id = fixture.away_external_id ? teamMap[fixture.away_external_id] || null : null;

  const matchRecord = {
    tournament_id:  tournament.id,
    external_id:    String(fixture.external_id),
    stage:          normalizeStage(fixture.stage),
    home_team_id,
    away_team_id,
    home_label:     fixture.home_label || null,
    away_label:     fixture.away_label || null,
    venue_id,
    kickoff_at:     fixture.kickoff_at || null,
    status:         normalizeStatus(fixture.status),
    last_synced_at: new Date().toISOString(),
  };

  // Skip if stage doesn't map cleanly
  if (!matchRecord.stage) return;

  const { error, data: upsertedMatch } = await supabase
    .from('matches')
    .upsert(matchRecord, { onConflict: 'tournament_id,external_id' })
    .select('id')
    .single();

  if (error) {
    console.error('[FixtureSync] Upsert error:', error.message);
    return;
  }

  // ── Link this match back to its bracket_slot ────────────────
  // The slot for this stage was already populated with the correct
  // home_team_id/away_team_id by the Bracket Engine when the previous
  // round's winners were confirmed. We just need to find that slot
  // (by matching the team pair, in either order) and attach match_id.
  // NOTE: this only works for rounds AFTER the first one — the first
  // round slots are assigned manually by admin via the bracket
  // assignment panel.
  if (home_team_id && away_team_id) {
    const { data: matchingSlot, error: slotFindError } = await supabase
      .from('bracket_slots')
      .select('id, home_team_id, away_team_id')
      .eq('tournament_id', tournament.id)
      .eq('stage', matchRecord.stage)
      .or(
        `and(home_team_id.eq.${home_team_id},away_team_id.eq.${away_team_id}),` +
        `and(home_team_id.eq.${away_team_id},away_team_id.eq.${home_team_id})`
      )
      .maybeSingle();

    if (slotFindError) {
      console.error('[FixtureSync] Slot lookup error:', slotFindError.message);
    } else if (matchingSlot) {
      const { error: slotUpdateError } = await supabase
        .from('bracket_slots')
        .update({ match_id: upsertedMatch.id })
        .eq('id', matchingSlot.id);

      if (slotUpdateError) {
        console.error('[FixtureSync] Slot link error:', slotUpdateError.message);
      }
    } else {
      console.warn(
        `[FixtureSync] No matching bracket_slot found for ${matchRecord.stage} ` +
        `(home=${home_team_id}, away=${away_team_id}) — match created but not linked to bracket.`
      );
    }
  }
}

// ── Generate TODAYS_MATCH events ─────────────────────────────
async function generateTodayEvents(tournamentId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // First, get the matches
  const { data: matches } = await supabase
    .from('matches')
    .select(`
      id, stage, kickoff_at, status,
      home_team_id,
      away_team_id,
      home_team:home_team_id (id, name, logo_url),
      away_team:away_team_id (id, name, logo_url)
    `)
    .eq('tournament_id', tournamentId)
    .gte('kickoff_at', today.toISOString())
    .lt('kickoff_at', tomorrow.toISOString())
    .in('status', ['scheduled', 'live']);

  for (const match of matches || []) {
    // Get home team owners with user photos
    const { data: homeOwnersData } = await supabase
      .from('team_owners')
      .select(`
        user_id,
        users (username, photo_url)
      `)
      .eq('team_id', match.home_team_id);

    // Get away team owners with user photos
    const { data: awayOwnersData } = await supabase
      .from('team_owners')
      .select(`
        user_id,
        users (username, photo_url)
      `)
      .eq('team_id', match.away_team_id);

    const homeOwners = homeOwnersData?.map(o => ({
      name: o.users?.username,
      photo: o.users?.photo_url || null,
    })) || [];

    const awayOwners = awayOwnersData?.map(o => ({
      name: o.users?.username,
      photo: o.users?.photo_url || null,
    })) || [];

    // Check if event already exists for today
    const { data: existing } = await supabase
      .from('events')
      .select('id')
      .eq('tournament_id', tournamentId)
      .eq('match_id', match.id)
      .eq('event_type', 'TODAYS_MATCH')
      .single();

    if (existing) continue;

    await supabase.from('events').insert({
      tournament_id: tournamentId,
      event_type:    'TODAYS_MATCH',
      match_id:      match.id,
      payload: {
        home_team:    match.home_team?.name,
        away_team:    match.away_team?.name,
        home_logo:    match.home_team?.logo_url || null,
        away_logo:    match.away_team?.logo_url || null,
        home_owners:  homeOwners,
        away_owners:  awayOwners,
        kickoff_at:   match.kickoff_at,
        stage:        match.stage,
      },
      display_from:  today.toISOString(),
      display_until: tomorrow.toISOString(),
    });
  }
}

// ── football-data.org fixture fetch ──────────────────────────
async function fetchFootballDataFixtures(competitionCode) {
  const res = await fetch(
    `${FOOTBALL_DATA_BASE}/competitions/${competitionCode}/matches`,
    { headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY } }
  );

  if (!res.ok) return [];
  const json = await res.json();

  return (json.matches || [])
    .filter(m => isKnockoutStage(m.stage))
    .map(m => ({
      external_id:      String(m.id),
      stage:            m.stage,
      status:           m.status,
      kickoff_at:       m.utcDate,
      home_external_id: m.homeTeam?.id ? String(m.homeTeam.id) : null,
      away_external_id: m.awayTeam?.id ? String(m.awayTeam.id) : null,
      home_label:       m.homeTeam?.name || null,
      away_label:       m.awayTeam?.name || null,
      venue: m.venue ? {
        external_id: slugify(m.venue),
        name:        m.venue,
        city:        null,
        country:     null,
      } : null,
    }));
}

// ── worldcup2026 fixture fetch ────────────────────────────────
async function fetchWorldCup2026Fixtures() {
  const res = await fetch(`${WORLDCUP2026_BASE}/matches`);
  if (!res.ok) return [];
  const json = await res.json();
  const matches = json.data || json.matches || json;

  return matches
    .filter(m => m.type === 'knockout' || m.stage_type === 'knockout')
    .map(m => ({
      external_id:      String(m.id),
      stage:            m.round || m.stage,
      status:           m.status,
      kickoff_at:       m.date || m.kickoff_at,
      home_external_id: m.home_team_id ? String(m.home_team_id) : null,
      away_external_id: m.away_team_id ? String(m.away_team_id) : null,
      home_label:       m.home_team_label || m.home_team?.name || null,
      away_label:       m.away_team_label || m.away_team?.name || null,
      venue: m.stadium_id ? {
        external_id: String(m.stadium_id),
        name:        m.stadium?.name_en || m.venue || 'TBD',
        city:        m.stadium?.city_en || null,
        country:     m.stadium?.country_en || null,
      } : null,
    }));
}

// ── Stage normalizer ──────────────────────────────────────────
// Maps API stage strings → our DB enum values
function normalizeStage(stage) {
  if (!stage) return null;
  const s = stage.toUpperCase().replace(/[\s-]/g, '_');
  const map = {
    'ROUND_OF_64':   'ROUND_OF_64',
    'LAST_64':       'ROUND_OF_64',
    'ROUND_OF_32':   'ROUND_OF_32',
    'LAST_32':       'ROUND_OF_32',
    'ROUND_OF_16':   'ROUND_OF_16',
    'LAST_16':       'ROUND_OF_16',
    'QUARTER_FINAL':  'QUARTER_FINALS',
    'QUARTER_FINALS': 'QUARTER_FINALS',
    'SEMI_FINAL':     'SEMI_FINALS',
    'SEMI_FINALS':    'SEMI_FINALS',
    'FINAL':          'FINAL',
    'THIRD_PLACE':    'FINAL',
  };
  const mapped = map[s] || null;
  if (!mapped) {
    console.warn(`[FixtureSync] Unrecognized stage "${stage}" (normalized: "${s}") — match skipped. Add it to normalizeStage() if this is a real knockout stage.`);
  }
  return mapped;
}

// ── Status normalizer ─────────────────────────────────────────
function normalizeStatus(status) {
  if (!status) return 'scheduled';
  const s = status.toUpperCase();
  if (['SCHEDULED', 'TIMED'].includes(s))                                    return 'scheduled';
  if (['IN_PLAY', 'LIVE', '1H', '2H', 'HT', 'ET', 'BT', 'P'].includes(s)) return 'live';
  if (['FINISHED', 'FT', 'AET', 'PEN'].includes(s))                         return 'finished';
  if (['POSTPONED'].includes(s))                                             return 'postponed';
  if (['CANCELLED', 'SUSPENDED'].includes(s))                                return 'cancelled';
  return 'scheduled';
}

// ── Helpers ───────────────────────────────────────────────────
function isKnockoutStage(stage) {
  if (!stage) return false;
  const knockout = [
    'ROUND_OF_64', 'LAST_64', 'ROUND_OF_32', 'LAST_32', 'ROUND_OF_16', 'LAST_16',
    'QUARTER_FINAL', 'QUARTER_FINALS', 'SEMI_FINAL', 'SEMI_FINALS', 'FINAL', 'THIRD_PLACE',
  ];
  return knockout.includes(stage.toUpperCase().replace(/[\s-]/g, '_'));
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}