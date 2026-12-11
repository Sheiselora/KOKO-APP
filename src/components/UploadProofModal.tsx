// ---------------------------------------------------------------------------
// KOKO — "Join & Upload Proof" modal
// Upload a photo, add a caption and tag your department. On submit the entry is
// written to the `posts` table (image → `posts` bucket) and the Cloud Archive.
// ---------------------------------------------------------------------------
import { Camera, ImagePlus, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { UNIABUJA_FACULTIES } from '../data/uniabujaDirectory'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { fileToDataUrl } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Challenge } from '../types'
import { Modal } from './ui'

/** Every department in the official UniAbuja directory, de-duplicated. */
const DEPARTMENTS = Array.from(
  new Set(UNIABUJA_FACULTIES.flatMap((f) => f.departments)),
).sort((a, b) => a.localeCompare(b))

export function UploadProofModal({
  open,
  onClose,
  challenge,
}: {
  open: boolean
  onClose: () => void
  challenge: Challenge | null
}) {
  const { user, addPost, requireAuth } = useApp()
  const [image, setImage] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [department, setDepartment] = useState(user?.department ?? DEPARTMENTS[0])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!challenge) return null

  const reset = () => {
    setImage(null)
    setFile(null)
    setCaption('')
    setDepartment(user?.department ?? DEPARTMENTS[0])
    setError(null)
    setSubmitting(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleFile = async (picked: File | undefined) => {
    if (!picked) return
    if (!picked.type.startsWith('image/')) {
      setError('Please choose an image file.')
      return
    }
    setFile(picked)
    setImage(await fileToDataUrl(picked))
    setError(null)
  }

  const submit = async () => {
    if (!caption.trim() && !file) {
      setError('Add a photo or a caption to join the challenge.')
      return
    }
    if (!requireAuth() || !user) return
    setSubmitting(true)
    try {
      let imageUrl: string | undefined
      if (file) imageUrl = await uploadToBucket(BUCKETS.posts, user.id, 'challenge', file)

      await addPost({
        text:
          caption.trim() ||
          `${challenge.title} entry — ${challenge.theme.replace(/[^\w\s&']/g, '').trim()}`,
        imageUrl,
        category: 'Challenge Entry',
        isChallengeEntry: true,
        departmentTag: department,
      })
      reset()
      onClose()
    } catch {
      setError('Could not submit that entry. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Join the Challenge"
      footer={
        <button onClick={submit} disabled={submitting} className="btn-primary w-full disabled:opacity-70">
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {submitting ? 'Posting entry…' : 'Post entry & save to archive'}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-cream p-3">
          <p className="font-display font-bold text-cocoa">{challenge.title}</p>
          <p className="text-xs text-taupe">{challenge.theme}</p>
        </div>

        {/* Photo picker */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-taupe">
            Your photo
          </label>
          {image ? (
            <div className="relative overflow-hidden rounded-2xl border border-line">
              <img src={image} alt="Challenge proof preview" className="h-56 w-full object-cover" />
              <button
                onClick={() => {
                  setImage(null)
                  setFile(null)
                  if (fileRef.current) fileRef.current.value = ''
                }}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-cocoa/70 text-white backdrop-blur"
                aria-label="Remove photo"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileRef.current?.click()}
              className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cream text-taupe hover:border-coral hover:text-coral"
            >
              <ImagePlus size={26} />
              <span className="text-sm font-semibold">Tap to upload your photo</span>
              <span className="text-[11px]">JPG or PNG · saved to your cloud archive</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        {/* Caption */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-taupe">
            Caption
          </label>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={3}
            maxLength={220}
            placeholder="Say something about your entry…"
            className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
          />
          <p className="mt-1 text-right text-[11px] text-taupe/70">{caption.length}/220</p>
        </div>

        {/* Department tag */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-taupe">
            Tag your department
          </label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
          >
            {DEPARTMENTS.map((dep) => (
              <option key={dep} value={dep}>
                {dep}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="rounded-xl bg-coral/10 px-3 py-2 text-xs font-semibold text-coral">{error}</p>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-taupe">
          <Camera size={12} /> Entries are visible on the live feed and stored in your Profile card.
        </p>
      </div>
    </Modal>
  )
}
