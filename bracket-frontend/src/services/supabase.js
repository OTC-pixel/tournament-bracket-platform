// src/services/supabase.js
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export default supabase;

// ── Upload avatar to Supabase Storage ─────────────────────────
export async function uploadAvatar(file, username) {
  // Validate file
  if (!file) throw new Error('No file selected');
  if (file.size > 2 * 1024 * 1024) throw new Error('File must be under 2MB');
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Only JPG, PNG, WebP or GIF allowed');
  }

  const ext      = file.name.split('.').pop();
  const filename = `${username}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(filename, file, { upsert: true });

  if (error) throw new Error('Upload failed: ' + error.message);

  const { data } = supabase.storage
    .from('avatars')
    .getPublicUrl(filename);

  return data.publicUrl;
}