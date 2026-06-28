// src/services/auth.service.js
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import supabase from '../config/supabase.js';

// ── Token Generation ──────────────────────────────────────────
export function generateToken(admin) {
  return jwt.sign(
    {
      id:       admin.id,
      username: admin.username,
      role:     admin.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

// ── Login ─────────────────────────────────────────────────────
export async function loginAdmin({ username, password }) {
  // 1. Find admin by username
  const { data: admin, error } = await supabase
    .from('admins')
    .select('id, username, email, role, password_hash, is_active')
    .eq('username', username)
    .single();

  if (error || !admin) {
    throw new Error('Invalid credentials');
  }

  // 2. Check account is active
  if (!admin.is_active) {
    throw new Error('Account is disabled');
  }

  // 3. Verify password with Argon2
  const valid = await argon2.verify(admin.password_hash, password);
  if (!valid) {
    throw new Error('Invalid credentials');
  }

  // 4. Update last login timestamp
  await supabase
    .from('admins')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', admin.id);

  // 5. Generate JWT
  const token = generateToken(admin);

  return {
    token,
    admin: {
      id:       admin.id,
      username: admin.username,
      email:    admin.email,
      role:     admin.role,
    },
  };
}

// ── Create Admin (super admin only) ──────────────────────────
export async function createAdmin({ username, email, password, role }, createdBy) {
  // Hash password
  const password_hash = await argon2.hash(password, {
    type:        argon2.argon2id,
    memoryCost:  65536,
    timeCost:    3,
    parallelism: 4,
  });

  const { data, error } = await supabase
    .from('admins')
    .insert({
      username,
      email,
      password_hash,
      role:       role || 'admin',
      created_by: createdBy,
    })
    .select('id, username, email, role, created_at')
    .single();

  if (error) {
    if (error.code === '23505') throw new Error('Username or email already exists');
    throw new Error('Failed to create admin');
  }

  return data;
}

// ── Get Admin Profile ─────────────────────────────────────────
export async function getAdminProfile(id) {
  const { data, error } = await supabase
    .from('admins')
    .select('id, username, email, role, last_login_at, created_at')
    .eq('id', id)
    .single();

  if (error || !data) throw new Error('Admin not found');
  return data;
}

// ── Deactivate Admin (super admin only) ───────────────────────
export async function deactivateAdmin(id) {
  const { error } = await supabase
    .from('admins')
    .update({ is_active: false })
    .eq('id', id)
    .neq('role', 'super_admin'); // cannot deactivate super admins

  if (error) throw new Error('Failed to deactivate admin');
}

// ── Get all admins (super admin only) ─────────────────────────
export async function getAllAdmins() {
  const { data, error } = await supabase
    .from('admins')
    .select('id, username, email, role, is_active, last_login_at, created_at')
    .order('created_at', { ascending: false });

  if (error) throw new Error('Failed to fetch admins');
  return data;
}