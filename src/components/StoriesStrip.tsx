// ---------------------------------------------------------------------------
// KOKO — Stories / Highlights strip
// A horizontal rail of live 24h stories (each with the coral story ring) plus
// an "Add Story" card that uploads a new story. When nobody has an active
// story the strip falls back to highlights derived from the latest posts.
// ---------------------------------------------------------------------------
import { ImagePlus, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { useApp } from '../store/AppContext'
import type { Author } from '../types'
import { Avatar, Modal } from './ui'

export function StoriesStrip({ onAddStory }: { onAddStory: () => void }) {
  const { posts, user, focusPost, stories, openStory, addStory } = useApp()
  const [composerOpen, setComposerOpen] = useState(false)
  const [caption, setCaption] = useState('')
  const [preview, setPreview] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const highlights = useMemo(() => {
    const seen = new Set<string>()
    const out: { author: Author; postId: string }[] = []
    for (const p of posts) {
      if (seen.has(p.author.id)) continue
      seen.add(p.author.id)
      out.push({ author: p.author, postId: p.id })
      if (out.length >= 8) break
    }
    return out
  }, [posts])

  const closeComposer = () => {
    setComposerOpen(false)
    setCaption('')
    setPreview('')
    setFile(null)
  }

  const pickFile = (f: File | null) => {
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const shareStory = async () => {
    if (!user || !file) return
    setBusy(true)
    try {
      const mediaUrl = await uploadToBucket(BUCKETS.stories, user.id, 'story', file)
      await addStory({ mediaUrl, mediaType: 'image', caption })
      closeComposer()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-3">
      <div className="no-scrollbar flex gap-3 overflow-x-auto">
        {/* Add Story card */}
        {user && (
          <button
            onClick={() => setComposerOpen(true)}
            className="relative flex h-[150px] w-[98px] shrink-0 flex-col justify-end overflow-hidden rounded-2xl border border-line bg-cream text-left"
          >
            <div className="h-[104px] w-full bg-gradient-to-br from-coral to-amber-400" />
            <div className="flex h-[46px] items-center justify-center">
              <span className="text-[11px] font-bold text-cocoa">Add Story</span>
            </div>
            <span className="absolute left-1/2 top-[86px] flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border-2 border-white bg-coral text-white">
              <Plus size={15} />
            </span>
          </button>
        )}

        {/* Live 24h stories — coral ring */}
        {stories.map((group) => (
          <button
            key={group.author.id}
            onClick={() => openStory(group.author.id)}
            className="flex h-[150px] w-[98px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white px-2"
          >
            <Avatar author={group.author} size={52} story />
            <span className="w-full truncate text-center text-[11px] font-semibold text-cocoa">
              {group.author.id === user?.id ? 'Your Story' : group.author.name}
            </span>
            <span className="w-full truncate text-center text-[10px] text-taupe">
              {group.stories.length} new
            </span>
          </button>
        ))}

        {/* Fallback highlights when no stories are live */}
        {stories.length === 0 &&
          highlights.map(({ author, postId }) => (
            <button
              key={author.id}
              onClick={() => focusPost(postId)}
              className="flex h-[150px] w-[98px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white px-2"
            >
              <span className="rounded-full bg-gradient-to-br from-coral to-amber-400 p-[2px]">
                <span className="block rounded-full bg-white p-[2px]">
                  <Avatar author={author} size={52} />
                </span>
              </span>
              <span className="w-full truncate text-center text-[11px] font-semibold text-cocoa">{author.name}</span>
              <span className="w-full truncate text-center text-[10px] text-taupe">{author.department}</span>
            </button>
          ))}

        {stories.length === 0 && highlights.length === 0 && (
          <div className="flex h-[150px] flex-1 items-center justify-center px-4 text-center text-xs text-taupe">
            No highlights yet — be the first to share a story.
          </div>
        )}
      </div>

      {/* Story composer */}
      <Modal
        open={composerOpen}
        onClose={closeComposer}
        title="Add to your Story"
        footer={
          <div className="flex gap-2">
            <button
              onClick={() => {
                closeComposer()
                onAddStory()
              }}
              className="btn-ghost flex-1 justify-center"
            >
              Post to feed
            </button>
            <button
              onClick={() => void shareStory()}
              disabled={!file || busy}
              className="btn-primary flex-1 justify-center disabled:opacity-50"
            >
              {busy ? 'Sharing…' : 'Share to Story'}
            </button>
          </div>
        }
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />
        <button
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-cream py-6 text-taupe"
        >
          {preview ? (
            <img src={preview} alt="Story preview" className="max-h-72 w-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs font-semibold">
              <ImagePlus size={22} />
              Choose a photo
            </span>
          )}
        </button>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={2}
          placeholder="Add a caption…"
          className="mt-3 w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
        />
      </Modal>
    </section>
  )
}
