// src/services/tournament.service.js
import supabase from '../config/supabase.js';
import { generateBracketSlots } from './bracket.service.js';
import { importTeamsFromAPI } from './team-import.service.js';

export const STAGE_ORDER = [
  'ROUND_OF_64',
  'ROUND_OF_32',
  'ROUND_OF_16',
  'QUARTER_FINALS',
  'SEMI_FINALS',
  'FINAL',
];

export async function createTournament({ name, year, tournament_type, logo_url, banner_url }, adminId) {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${year}`;

  console.log('[CreateTournament] Attempting insert:', { name, year, slug, tournament_type, adminId });

  const { data, error } = await supabase
    .from('tournaments')
    .insert({
      name,
      year,
      slug,
      tournament_type,
      logo_url:   logo_url   || null,
      banner_url: banner_url || null,
      status:     'setup',
      created_by: adminId,
    })
    .select()
    .single();

  if (error) {
    console.log('[CreateTournament] Supabase error:', JSON.stringify(error, null, 2));
    if (error.code === '23505') throw new Error('A tournament with this name and year already exists');
    throw new Error('Failed to create tournament');
  }

  return data;
}

export async function setTournamentStage(tournamentId, { starting_stage }) {
  if (!STAGE_ORDER.includes(starting_stage)) {
    throw new Error(`Invalid stage. Must be one of: ${STAGE_ORDER.join(', ')}`);
  }

  const { data, error } = await supabase
    .from('tournaments')
    .update({ starting_stage })
    .eq('id', tournamentId)
    .eq('status', 'setup')
    .select()
    .single();

  if (error || !data) throw new Error('Tournament not found or already active');
  return data;
}

export async function setDataSource(tournamentId, { data_source, external_id, bbc_tournament_slug }) {
  const validSources = ['football-data', 'worldcup2026', 'manual'];
  if (!validSources.includes(data_source)) {
    throw new Error(`Invalid data source. Must be one of: ${validSources.join(', ')}`);
  }

  const { data, error } = await supabase
    .from('tournaments')
    .update({ data_source, external_id, bbc_tournament_slug })
    .eq('id', tournamentId)
    .eq('status', 'setup')
    .select()
    .single();

  if (error || !data) throw new Error('Tournament not found or already active');
  return data;
}

export async function importTeams(tournamentId) {
  const { data: tournament, error } = await supabase
    .from('tournaments')
    .select('*')
    .eq('id', tournamentId)
    .single();

  if (error || !tournament) throw new Error('Tournament not found');
  if (!tournament.data_source || !tournament.external_id) {
    throw new Error('Data source not configured. Complete Step 3 first');
  }

  const teams = await importTeamsFromAPI(tournament);

  const teamRecords = teams.map(t => ({
    tournament_id: tournamentId,
    name:          t.name,
    short_code:    t.short_code || null,
    logo_url:      t.logo_url   || null,
    team_type:     tournament.tournament_type === 'national' ? 'national' : 'club',
    external_id:   String(t.external_id),
  }));

  const { data: inserted, error: insertError } = await supabase
    .from('teams')
    .upsert(teamRecords, { onConflict: 'tournament_id,external_id' })
    .select();

  if (insertError) throw new Error('Failed to save teams: ' + insertError.message);

  return inserted;
}

export async function generateBracket(tournamentId) {
  const { data: tournament, error } = await supabase
    .from('tournaments')
    .select('*, teams(*)')
    .eq('id', tournamentId)
    .single();

  if (error || !tournament) throw new Error('Tournament not found');
  if (!tournament.starting_stage) throw new Error('Starting stage not set. Complete Step 2 first');
  if (!tournament.teams?.length)  throw new Error('No teams found. Complete Step 4 first');

  const slots = await generateBracketSlots(tournament);

  await supabase
    .from('tournaments')
    .update({ status: 'active' })
    .eq('id', tournamentId);

  await supabase.from('events').insert({
    tournament_id: tournamentId,
    event_type:    'TOURNAMENT_CREATED',
    payload: {
      name:           tournament.name,
      year:           tournament.year,
      starting_stage: tournament.starting_stage,
      team_count:     tournament.teams.length,
    },
    display_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  });

  return { slots, message: 'Bracket generated successfully' };
}

export async function getAllTournaments() {
  const { data, error } = await supabase
    .from('tournaments')
    .select('id, name, year, slug, logo_url, tournament_type, starting_stage, status, data_source, created_at')
    .order('created_at', { ascending: false });

  if (error) throw new Error('Failed to fetch tournaments');
  return data;
}

export async function getTournament(idOrSlug) {
  const isUUID = /^[0-9a-f-]{36}$/.test(idOrSlug);
  const filter = isUUID ? { id: idOrSlug } : { slug: idOrSlug };

  const { data, error } = await supabase
    .from('tournaments')
    .select(`
      *,
      teams (id, name, short_code, logo_url, team_type, is_eliminated),
      venues (id, name, city, country)
    `)
    .match(filter)
    .single();

  if (error || !data) throw new Error('Tournament not found');
  return data;
}

export async function resetTournament(tournamentId) {
  await supabase.from('events').delete().eq('tournament_id', tournamentId);
  await supabase.from('bracket_slots').delete().eq('tournament_id', tournamentId);
  await supabase.from('matches').delete().eq('tournament_id', tournamentId);
  await supabase.from('team_owners').delete().eq('tournament_id', tournamentId);
  await supabase.from('venues').delete().eq('tournament_id', tournamentId);
  await supabase.from('teams').delete().eq('tournament_id', tournamentId);

  const { error } = await supabase
    .from('tournaments')
    .update({
      status:         'setup',
      starting_stage: null,
      data_source:    'football-data',
      external_id:    null,
    })
    .eq('id', tournamentId);

  if (error) throw new Error('Failed to reset tournament');
  return { message: 'Tournament reset successfully. Users and admins preserved.' };
}