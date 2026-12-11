// ---------------------------------------------------------------------------
// KOKO — Friday Night Tea Room helpers
// ---------------------------------------------------------------------------
// Pure, UI-facing helpers for the anonymous Tea Room:
//   • Receipt/evidence file validation
//   • Receipt uploads -> Supabase Storage bucket `friday-receipts`
//
// Persisting drops + flags now lives in `src/lib/db.ts` (Postgres), so this
// module stays focused on the client-side media concerns.
// ---------------------------------------------------------------------------

import { BUCKETS, uploadToBucket } from './supabase'

/** A drop is auto-hidden once it reaches this many flags (see schema.sql). */
export const FLAG_HIDE_THRESHOLD = 5

export type MediaType = 'image' | 'video'

export interface UploadedReceipt {
  url: string
  type: MediaType
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const MAX_IMAGE_BYTES = 8 * 1024 * 1024 // 8 MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024 // 60 MB (short clips)

/** Classify an uploaded file as an image/video receipt, or null if unsupported. */
export function evidenceType(file: File): MediaType | null {
  if (IMAGE_TYPES.includes(file.type) || file.type.startsWith('image/')) return 'image'
  if (VIDEO_TYPES.includes(file.type) || file.type.startsWith('video/')) return 'video'
  return null
}

/**
 * Client-side pre-upload guard. Rejects non-media files, unsupported formats
 * and unsafe sizes. Returns an error message, or null when the file is fine.
 *
 * This blocks obvious misuse (executables, oversized files). Explicit-content
 * detection should additionally be enforced server-side; here it is handled by
 * the flag/report flow (see `flagAnonymousPost` in `src/lib/db.ts`).
 */
export function validateEvidenceFile(file: File): string | null {
  const type = evidenceType(file)
  if (!type) {
    return 'Receipts must be a photo (JPG, PNG, WEBP, GIF) or a short video (MP4, WEBM, MOV).'
  }
  const limit = type === 'image' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES
  if (file.size > limit) {
    return `That ${type} is too large — max ${Math.round(limit / (1024 * 1024))}MB.`
  }
  return null
}

/**
 * Upload a receipt to `friday-receipts/{userId}/{sessionDate}/…` and return its
 * public URL + media type. Falls back to a local data URL when Supabase isn't
 * configured so the UI still works offline. The drop itself stays anonymous —
 * only the *storage path* carries the uploader id (required by the bucket's RLS
 * policy); no author is ever written to the `anonymous_posts` row.
 */
export async function uploadReceipt(
  file: File,
  userId: string,
  sessionDate: string,
): Promise<UploadedReceipt> {
  const type = evidenceType(file)
  if (!type) throw new Error('Unsupported receipt file.')
  const url = await uploadToBucket(BUCKETS.fridayReceipts, userId, sessionDate, file)
  return { url, type }
}
