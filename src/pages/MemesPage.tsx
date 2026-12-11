// ---------------------------------------------------------------------------
// KOKO — Memes tab
// A grid of campus memes with tag filters, quick reactions and a composer.
// Backed by Supabase; the empty wall invites the first meme.
// ---------------------------------------------------------------------------
import { ImagePlus, Plus, Send, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Avatar, Chip, EmptyState, Modal, SectionHeader } from '../components/ui'
import { ReactionBar } from '../components/ReactionBar'
import { REACTIONS } from '../lib/reactions'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { relativeTime } from '../lib/time'
import { fileToDataUrl } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Meme } from '../types'

const EMOJI_CHOICES = ['😂', '😭', '🕺', '☔', '📚', '🔥', '🧠', '🎧', '💀', '🙃', '😅', '👀']

function MemeCard({ meme }: { meme: Meme }) {
  const { reactToMeme } = useApp()
  return (
    <article className="card overflow-hidden">
      {/* Visual */}
      {meme.imageUrl ? (
        <img src={meme.imageUrl} alt="Meme" loading="lazy" className="h-40 w-full object-cover" />
      ) : (
        <div className="flex h-40 items-center justify-center bg-gradient-to-br from-coral/15 via-cream to-amber-100">
          <span className="text-6xl">{meme.emoji}</span>
        </div>
      )}

      <div className="p-3">
        <p className="text-sm font-medium leading-snug text-cocoa">{meme.caption}</p>
        <div className="mt-2 flex items-center gap-2">
          <Avatar author={meme.author} size={22} />
          <span className="text-[11px] text-taupe">
            {meme.author.name} · {relativeTime(meme.createdAt)}
          </span>
        </div>
        <div className="mt-2">
          <ReactionBar
            defs={REACTIONS}
            reactions={meme.reactions}
            myReaction={meme.myReaction}
            onReact={(r) => reactToMeme(meme.id, r)}
          />
        </div>
      </div>
    </article>
  )
}

function MemeComposer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addMeme, user, requireAuth } = useApp()
  const [caption, setCaption] = useState('')
  const [emoji, setEmoji] = useState('😂')
  const [image, setImage] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [tagInput, setTagInput] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const reset = () => {
    setCaption('')
    setEmoji('😂')
    setImage(null)
    setFile(null)
    setTagInput('')
    setBusy(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const submit = async () => {
    if (!caption.trim() || busy) return
    if (!requireAuth() || !user) return
    setBusy(true)
    try {
      let imageUrl: string | undefined
      if (file) imageUrl = await uploadToBucket(BUCKETS.memes, user.id, 'wall', file)
      await addMeme({
        caption: caption.trim(),
        emoji,
        imageUrl,
        tags: tagInput
          .split(/[,\s]+/)
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 4),
      })
      reset()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Drop a meme"
      footer={
        <button onClick={submit} disabled={!caption.trim() || busy} className="btn-primary w-full disabled:opacity-40">
          <Send size={16} /> Post meme
        </button>
      }
    >
      <div className="space-y-4">
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          placeholder="The joke goes here…"
          className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm focus:border-coral focus:outline-none"
        />

        {/* Emoji picker */}
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-taupe">
            Pick a reaction face
          </p>
          <div className="flex flex-wrap gap-2">
            {EMOJI_CHOICES.map((e) => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                className={`flex h-10 w-10 items-center justify-center rounded-2xl border text-xl ${
                  emoji === e ? 'border-coral bg-coral/10' : 'border-line bg-white'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* Optional image */}
        {image ? (
          <div className="relative overflow-hidden rounded-2xl border border-line">
            <img src={image} alt="Meme preview" className="h-44 w-full object-cover" />
            <button
              onClick={() => {
                setImage(null)
                setFile(null)
                if (fileRef.current) fileRef.current.value = ''
              }}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-cocoa/70 text-white"
              aria-label="Remove image"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => fileRef.current?.click()}
            className="flex h-24 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cream text-sm font-semibold text-taupe hover:border-coral hover:text-coral"
          >
            <ImagePlus size={18} /> Add an image (optional)
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const picked = e.target.files?.[0]
            if (picked?.type.startsWith('image/')) {
              setFile(picked)
              setImage(await fileToDataUrl(picked))
            }
          }}
        />

        <input
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          placeholder="tags (comma separated) e.g. exams, hostel"
          className="w-full rounded-2xl border border-line bg-white p-3 text-sm focus:border-coral focus:outline-none"
        />
      </div>
    </Modal>
  )
}

export function MemesPage() {
  const { memes } = useApp()
  const [activeTag, setActiveTag] = useState<string>('All')
  const [composerOpen, setComposerOpen] = useState(false)

  const tags = useMemo(() => {
    const set = new Set<string>()
    memes.forEach((m) => m.tags.forEach((t) => set.add(t)))
    return ['All', ...set]
  }, [memes])

  const visible = useMemo(
    () => (activeTag === 'All' ? memes : memes.filter((m) => m.tags.includes(activeTag))),
    [memes, activeTag],
  )

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Meme Wall"
        subtitle="Campus humour, judgement-free zone"
        action={
          <button onClick={() => setComposerOpen(true)} className="btn-ghost px-3 py-2 text-xs">
            <Plus size={14} /> Post
          </button>
        }
      />

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {tags.map((tag) => (
          <Chip key={tag} active={activeTag === tag} onClick={() => setActiveTag(tag)}>
            {tag === 'All' ? 'All' : `#${tag}`}
          </Chip>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          emoji="😶"
          title={memes.length === 0 ? 'The meme wall is empty' : 'No memes with this tag'}
          hint="Be the first to post one."
          action={{ label: 'Post the first meme', onClick: () => setComposerOpen(true) }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {visible.map((meme) => (
            <MemeCard key={meme.id} meme={meme} />
          ))}
        </div>
      )}

      <MemeComposer open={composerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  )
}
