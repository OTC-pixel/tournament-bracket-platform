// scripts/setup-admin.js
// ── Run this ONCE after deploying schema.sql ──────────────────
// Usage: node scripts/setup-admin.js
// Then delete or secure this file
import 'dotenv/config';
import argon2 from 'argon2';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// ✏️  Set your real credentials here before running
const SUPER_ADMIN = {
  username: 'superadmin',
  email:    'admin@bracketchallenge.com',
  password: '11042004', // ← change this
};

async function setup() {
  console.log('🔐 Hashing password...');

  const password_hash = await argon2.hash(SUPER_ADMIN.password, {
    type:        argon2.argon2id,
    memoryCost:  65536,
    timeCost:    3,
    parallelism: 4,
  });

  console.log('📝 Updating super admin in database...');

  const { error } = await supabase
    .from('admins')
    .update({
      username:      SUPER_ADMIN.username,
      email:         SUPER_ADMIN.email,
      password_hash: password_hash,
    })
    .eq('role', 'super_admin');

  if (error) {
    console.error('❌ Failed:', error.message);
    process.exit(1);
  }

  console.log('✅ Super admin set up successfully');
  console.log(`   Username: ${SUPER_ADMIN.username}`);
  console.log(`   Email:    ${SUPER_ADMIN.email}`);
  console.log('\n⚠️  Clear the password from this file now!');
}

setup();
