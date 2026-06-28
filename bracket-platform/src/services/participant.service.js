// src/services/participant.service.js
import supabase from '../config/supabase.js';

// ── Register new participant ───────────────────────────────────
export async function registerParticipant({ username, photo_url, preferred_team_id, preferred_team_name }) {
  const { data, error } = await supabase
    .from('users')
    .insert({
      username,
      photo_url:           photo_url           || null,
      preferred_team_id:   preferred_team_id   || null,
      preferred_team_name: preferred_team_name || null,
      status:              'pending',
    })
    .select('id, username, photo_url, status, preferred_team_name, created_at')
    .single();

  if (error) {
    if (error.code === '23505') throw new Error('Username already taken');
    throw new Error('Failed to register participant');
  }

  return data;
}

// ── Get all participants ───────────────────────────────────────
export async function getAllParticipants({ status } = {}) {
  let query = supabase
  .from('users')
  .select(`
    id, username, photo_url, status, approved_at, created_at,
    preferred_team_name,
    team_owners (
      team_id, tournament_id, assigned_at,
      team:team_id (id, name, short_code, logo_url),
      tournament:tournament_id (id, name, year)
    )
  `)
  .order('created_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw new Error('Failed to fetch participants');
  return data;
}

// ── Get single participant ─────────────────────────────────────
export async function getParticipant(id) {
  const { data, error } = await supabase
    .from('users')
    .select(`
      id, username, photo_url, status, approved_at, created_at,
      team_owners (
        team_id,
        tournament_id,
        assigned_at,
        team:team_id (id, name, short_code, logo_url),
        tournament:tournament_id (id, name, year)
      )
    `)
    .eq('id', id)
    .single();

  if (error || !data) throw new Error('Participant not found');
  return data;
}

// ── Approve participant (admin only) ──────────────────────────
export async function approveParticipant(id, adminId) {
  const { data, error } = await supabase
    .from('users')
    .update({
      status:      'approved',
      approved_by: adminId,
      approved_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'pending') // only approve pending users
    .select('id, username, photo_url, status, approved_at')
    .single();

  if (error || !data) throw new Error('Participant not found or already approved');
  return data;
}

// ── Upload photo URL (after file stored externally) ───────────
export async function updateParticipantPhoto(id, photo_url) {
  const { data, error } = await supabase
    .from('users')
    .update({ photo_url })
    .eq('id', id)
    .select('id, username, photo_url')
    .single();

  if (error || !data) throw new Error('Participant not found');
  return data;
}

// ── Get pending participants count ────────────────────────────
export async function getPendingCount() {
  const { count, error } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  if (error) throw new Error('Failed to count pending participants');
  return count;
}

// ── Reject participant (admin only) ───────────────────────────
export async function rejectParticipant(id, adminId) {
  const { data, error } = await supabase
    .from('users')
    .update({
      status:      'rejected',
      approved_by: adminId,
      approved_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id, username, status')
    .single();

  if (error || !data) throw new Error('Participant not found or already processed');
  return data;
}

// ── Delete participant ─────────────────────────────────────────
export async function deleteParticipant(id) {
  const { error } = await supabase
    .from('users')
    .delete()
    .eq('id', id);

  if (error) throw new Error('Failed to delete participant');
}