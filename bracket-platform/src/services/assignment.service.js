import supabase from '../config/supabase.js';

export async function assignTeam({ tournament_id, team_id, user_id }, adminId) {
  const { data: user } = await supabase
    .from('users')
    .select('id, username, status')
    .eq('id', user_id)
    .single();

  if (!user) throw new Error('Participant not found');
  if (user.status !== 'approved') throw new Error('Participant must be approved before team assignment');

  const { data: team } = await supabase
    .from('teams')
    .select('id, name, is_eliminated')
    .eq('id', team_id)
    .eq('tournament_id', tournament_id)
    .single();

  if (!team) throw new Error('Team not found in this tournament');
  if (team.is_eliminated) throw new Error('Cannot assign an eliminated team');

  // One participant → one team still applies
  const { data: existing } = await supabase
    .from('team_owners')
    .select('id')
    .eq('tournament_id', tournament_id)
    .eq('user_id', user_id)
    .single();

  if (existing) throw new Error('This participant is already assigned a team in this tournament');

  const { data, error } = await supabase
    .from('team_owners')
    .insert({ tournament_id, team_id, user_id, assigned_by: adminId })
    .select(`
      id, assigned_at,
      team:team_id (id, name, short_code, logo_url),
      user:user_id (id, username, photo_url),
      tournament:tournament_id (id, name, year)
    `)
    .single();

  if (error) throw new Error('Failed to assign team: ' + error.message);

  await supabase.from('events').insert({
    tournament_id,
    event_type: 'TEAM_ASSIGNED',
    team_id,
    user_id,
    payload: { team_name: team.name, participant_name: user.username },
    display_until: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
  });

  return data;
}

export async function getTournamentAssignments(tournament_id) {
  const { data, error } = await supabase
    .from('team_owners')
    .select(`
      id, assigned_at,
      team:team_id (id, name, short_code, logo_url, is_eliminated),
      user:user_id (id, username, photo_url, status)
    `)
    .eq('tournament_id', tournament_id)
    .order('assigned_at', { ascending: false });

  if (error) throw new Error('Failed to fetch assignments');
  return data;
}

export async function getTeamsWithOwners(tournament_id) {
  const { data, error } = await supabase
    .from('teams')
    .select(`
      id, name, short_code, logo_url, is_eliminated,
      team_owners (
        id, assigned_at,
        user:user_id (id, username, photo_url)
      )
    `)
    .eq('tournament_id', tournament_id)
    .order('name');

  if (error) throw new Error('Failed to fetch teams with owners');
  return data;
}

export async function getUnassignedParticipants(tournament_id) {
  const { data: assigned } = await supabase
    .from('team_owners')
    .select('user_id')
    .eq('tournament_id', tournament_id);

  const assignedIds = (assigned || []).map(a => a.user_id);

  let query = supabase
    .from('users')
    .select('id, username, photo_url')
    .eq('status', 'approved');

  if (assignedIds.length > 0) {
    query = query.not('id', 'in', `(${assignedIds.join(',')})`);
  }

  const { data, error } = await query.order('username');
  if (error) throw new Error('Failed to fetch unassigned participants');
  return data;
}

export async function removeAssignment(assignment_id) {
  const { error } = await supabase
    .from('team_owners')
    .delete()
    .eq('id', assignment_id);

  if (error) throw new Error('Failed to remove assignment');
}