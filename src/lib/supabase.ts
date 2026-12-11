// ---------------------------------------------------------------------------
// KOKO — Supabase client
// ---------------------------------------------------------------------------
// Wires up Supabase Auth, Postgres and Storage using the `NEXT_PUBLIC_*` env
// vars (Vite is configured with `envPrefix: ['VITE_', 'NEXT_PUBLIC_']`, see
// vite.config.ts). When the keys are missing the client is `null` and the app
// transparently renders warm empty states — no dummy data, no crash.
//
// To connect a real project:
//   1. Copy `.env.example` -> `.env`
//   2. Paste your Project URL + anon key
//   3. Run the SQL in `supabase/schema.sql` in the Supabase SQL editor
//   4. Restart the dev server (`npm run dev`)
// ---------------------------------------------------------------------------

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url =
  (import.meta.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined) ??
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)
const anonKey =
  (import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined) ??
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)

/** Env keys required for a live Supabase connection. */
const missingKeys = [
  ...(url ? [] : ['NEXT_PUBLIC_SUPABASE_URL']),
  ...(anonKey ? [] : ['NEXT_PUBLIC_SUPABASE_ANON_KEY']),
]

/** Public status object the UI reads to show the "connect Supabase" hint. */
export const supabaseStatus = {
  configured: missingKeys.length === 0,
  missingKeys,
} as const

/** The Supabase client, or `null` when the project isn't configured yet. */
export const supabase: SupabaseClient | null = supabaseStatus.configured
  ? createClient(url as string, anonKey as string, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 5 } },
    })
  : null

/** Storage buckets used across KOKO (created by `supabase/schema.sql`). */
export const BUCKETS = {
  posts: 'posts',
  events: 'events',
  studyVault: 'study-vault',
  fridayReceipts: 'friday-receipts',
  memories: 'memories',
  memes: 'memes',
  marketplace: 'marketplace',
  branding: 'branding',
  avatars: 'avatars',
  covers: 'covers',
  stories: 'stories',
  voiceNotes: 'voice-notes',
  verificationProofs: 'verification-proofs',
} as const

/**
 * Upload a file to a Storage bucket under `{userId}/{folder}/{name}` and return
 * its public URL. Falls back to a local data URL when Supabase isn't configured
 * so previews still work offline.
 */
export async function uploadToBucket(
  bucket: string,
  userId: string,
  folder: string,
  file: File,
): Promise<string> {
  if (!supabase) return fileToDataUrl(file)
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'file'
  const path = `${userId}/${folder}/${Date.now()}-${safeName}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

/** Read a File into a data URL (offline fallback for previews/uploads). */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
