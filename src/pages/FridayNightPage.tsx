// ---------------------------------------------------------------------------
// Coco — Friday Night Tea Room
// The recurring 11:00 PM – 12:00 AM WAT campus "tea & gist" drop. Students spill
// anonymous campus gist and attach receipts (photos & short videos). Identity is
// always stripped; a Flag button auto-hides a drop once it collects enough flags.
// ---------------------------------------------------------------------------
import {
  AlertTriangle,
  Camera,
  Coffee,
  EyeOff,
  Flag,
  ImagePlus,
  Loader2,
  Lock,
  Radio,
  Send,
  Trash2,
  Users,
  VenetianMask,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ReactionBar } from '../components/ReactionBar'
import { EmptyState, SectionHeader } from '../components/ui'
import { evidenceType, uploadReceipt, validateEvidenceFile } from '../lib/fridayRoom'
import { useNow } from '../lib/hooks'
import { TEA_REACTIONS, totalReactions } from '../lib/reactions'
import { formatCountdown, formatFridayLabel, fridaySessionDates, getFridayRoomStatus, relativeTime } from '../lib/time'
import { cx, formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { AnonymousPost } from '../types'

// --- Anonymous drop card ----------------------------------------------------

function TeaCard({ post, readOnly = false }: { post: AnonymousPost; readOnly?: boolean }) {
  const { reactToAnonymousPost, flagAnonymousPost, deleteAnonymousPost, isAdmin } = useApp()
  const [flagged, setFlagged] = useState(false)

  // Compact reaction summary shown on archived (read-only) drops.
  const topReactions = useMemo(
    () =>
      TEA_REACTIONS.map((r) => ({ ...r, count: post.reactions[r.key] }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3),
    [post.reactions],
  )

  return (
    <article className="card animate-fade-in overflow-hidden p-4">
      {/* Anonymous header — no names, no avatars, ever. */}
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-coral text-white">
          <Coffee size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate font-bold text-cocoa">{post.anonymousId}</p>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
              <EyeOff size={10} /> Anonymous
            </span>
          </div>
          <p className="text-[11px] text-taupe/80">{relativeTime(post.createdAt)}</p>
        </div>
        {post.flags > 0 && (
          <span className="shrink-0 text-[10px] font-semibold text-taupe/60">
            {post.flags} flag{post.flags === 1 ? '' : 's'}
          </span>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => deleteAnonymousPost(post.id)}
            aria-label="Remove drop"
            className="shrink-0 text-taupe/60 transition-colors hover:text-coral"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Gist */}
      {post.text && (
        <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-cocoa">{post.text}</p>
      )}

      {/* Receipt / evidence */}
      {post.mediaUrl && (
        <figure className="mt-3 overflow-hidden rounded-2xl border border-line">
          <figcaption className="flex items-center gap-1.5 bg-amber-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
            <Camera size={12} /> RECEIPT ATTACHED 📸
          </figcaption>
          {post.mediaType === 'video' ? (
            <video src={post.mediaUrl} controls playsInline className="w-full bg-black" />
          ) : (
            <img
              src={post.mediaUrl}
              alt="Anonymous receipt"
              loading="lazy"
              className="w-full object-cover"
            />
          )}
        </figure>
      )}

      {/* Reactions */}
      <div className="mt-3">
        {readOnly ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {topReactions.map((r) => (
              <span key={r.key} className="chip">
                {r.emoji} {r.count}
              </span>
            ))}
            <span className="text-[11px] text-taupe">
              {formatNumber(totalReactions(post.reactions))} reactions
            </span>
          </div>
        ) : (
          <ReactionBar
            defs={TEA_REACTIONS}
            tone="tea"
            reactions={post.reactions}
            myReaction={post.myReaction}
            onReact={(reaction) => reactToAnonymousPost(post.id, reaction)}
          />
        )}
      </div>

      {/* Flag / report — auto-hides the drop at the moderation threshold. */}
      {!readOnly && (
        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
          <p className="text-[10px] text-taupe/60">Keep it receipts, not nudity or threats.</p>
          <button
            type="button"
            disabled={flagged}
            onClick={() => {
              flagAnonymousPost(post.id)
              setFlagged(true)
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-taupe/70 transition-colors hover:text-coral disabled:opacity-50"
          >
            <Flag size={12} /> {flagged ? 'Flagged' : 'Flag'}
          </button>
        </div>
      )}
    </article>
  )
}

// --- Anonymous composer -----------------------------------------------------

function TeaComposer({ sessionDate }: { sessionDate: string }) {
  const { addAnonymousPost, user, requireAuth } = useApp()
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ url: string; type: 'image' | 'video' } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const reset = () => {
    setText('')
    setFile(null)
    setPreview(null)
    setError(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    if (!picked) return
    const problem = validateEvidenceFile(picked)
    if (problem) {
      setFile(null)
      setPreview(null)
      setError(problem)
      return
    }
    setError(null)
    setFile(picked)
    setPreview({ url: URL.createObjectURL(picked), type: evidenceType(picked)! })
  }

  const submit = async () => {
    if (!text.trim() && !file) return
    if (!requireAuth() || !user) return
    setBusy(true)
    setError(null)
    try {
      let mediaUrl: string | undefined
      let mediaType: 'image' | 'video' | null = null
      if (file) {
        const uploaded = await uploadReceipt(file, user.id, sessionDate)
        mediaUrl = uploaded.url
        mediaType = uploaded.type
      }
      await addAnonymousPost({ text: text.trim(), mediaUrl, mediaType, sessionDate })
      reset()
    } catch {
      setError('Could not upload that receipt. Try a smaller file.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-semibold text-taupe">
          <Coffee size={14} className="text-coral" /> Spill it anonymously — no names, ever.
        </span>
        {/* The Tea Room is always anonymous, so this toggle is locked ON. */}
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-coral/10 px-2.5 py-1 text-[11px] font-bold text-coral">
          <VenetianMask size={13} /> Post Anonymously 🎭
        </span>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={500}
        placeholder="Drop the gist, the rumour, the receipt… what's the tea? ☕"
        className="mt-2 w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm placeholder:text-taupe/60 focus:border-coral focus:outline-none"
      />

      {preview ? (
        <div className="relative mt-2 overflow-hidden rounded-2xl border border-line">
          <span className="absolute left-2 top-2 z-10 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
            RECEIPT ATTACHED 📸
          </span>
          {preview.type === 'video' ? (
            <video src={preview.url} controls playsInline className="w-full bg-black" />
          ) : (
            <img src={preview.url} alt="Receipt preview" className="h-48 w-full object-cover" />
          )}
          <button
            type="button"
            onClick={() => {
              setFile(null)
              setPreview(null)
              if (fileRef.current) fileRef.current.value = ''
            }}
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-cocoa/70 text-white"
            aria-label="Remove receipt"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-2 flex h-16 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-cream text-xs font-semibold text-taupe transition-colors hover:border-coral hover:text-coral"
        >
          <ImagePlus size={16} /> Attach a receipt (photo or short video)
        </button>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={onPick}
      />

      {error && (
        <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-coral">
          <AlertTriangle size={12} /> {error}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between">
        <span className="text-[10px] text-taupe/70">{text.length}/500</span>
        <button
          type="button"
          onClick={submit}
          disabled={busy || (!text.trim() && !file)}
          className="btn-primary px-4 py-2 text-xs disabled:opacity-40"
        >
          {busy ? (
            <>
              <Loader2 size={14} className="animate-spin" /> Uploading…
            </>
          ) : (
            <>
              <Send size={14} /> Drop it
            </>
          )}
        </button>
      </div>
    </div>
  )
}

// --- Page -------------------------------------------------------------------

export function FridayNightPage() {
  const { room, anonymousPosts, fridayPortalOpen } = useApp()
  const now = useNow(1000)
  const status = getFridayRoomStatus(now)
  // The portal lock is the admin-controlled source of truth: the room is only
  // open to students when an admin has unlocked it (see Admin Control Center).
  const scheduledLive = status.state === 'live'
  const isLive = fridayPortalOpen
  const sessions = fridaySessionDates(now)
  const [sort, setSort] = useState<'hot' | 'new'>('hot')

  const sortFn = useCallback(
    (a: AnonymousPost, b: AnonymousPost) =>
      sort === 'hot'
        ? totalReactions(b.reactions) - totalReactions(a.reactions)
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    [sort],
  )

  const feed = useMemo(
    () => ({
      current: anonymousPosts
        .filter((p) => !p.hidden && p.sessionDate === sessions.current)
        .sort(sortFn),
      previous: anonymousPosts
        .filter((p) => !p.hidden && p.sessionDate === sessions.previous)
        .sort(sortFn),
    }),
    [anonymousPosts, sessions.current, sessions.previous, sortFn],
  )

  return (
    <div className="space-y-5">
      {/* Tea Room hero */}
      <section className="relative overflow-hidden rounded-3xl bg-cocoa p-5 text-white shadow-soft">
        <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-coral/40 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-amber-500/20 blur-3xl" />

        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="chip border-white/15 bg-white/10 text-white">
              <Coffee size={12} className="text-coral" /> {formatFridayLabel(status.opensAt)}
            </span>
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-coral px-3 py-1 text-[11px] font-bold text-white">
                <Radio size={12} className="animate-pulse-live" /> LIVE NOW • Closes 12:00 AM
              </span>
            ) : scheduledLive ? (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                🔒 Locked by admin
              </span>
            ) : (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                Opens in {formatCountdown(Math.max(0, status.opensAt.getTime() - now.getTime()))}
              </span>
            )}
          </div>

          <h1 className="mt-3 font-display text-2xl font-extrabold">{room.title}</h1>
          <p className="mt-2 text-xs leading-relaxed text-white/75">{room.description}</p>

          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-coral" />
              <div className="leading-tight">
                <p className="font-display text-base font-bold">
                  {formatNumber(feed.current.length)}
                </p>
                <p className="text-[11px] text-white/60">drops tonight</p>
              </div>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[11px] text-white/60">All-time</p>
              <p className="text-xs font-semibold">
                {formatNumber(anonymousPosts.length)} drops spilled
              </p>
            </div>
          </div>

          {isLive ? (
            <p className="mt-3 text-center text-[11px] text-white/70">
              Locked at 12:00 AM sharp — {formatCountdown(Math.max(0, status.closesAt.getTime() - now.getTime()))}{' '}
              left to drop your receipts.
            </p>
          ) : (
            <p className="mt-3 text-center text-[11px] text-white/70">
              No names. No filters. Just receipts.
            </p>
          )}
        </div>
      </section>

      {/* Composer (live) or locked banner (outside Friday 11 PM – 12 AM) */}
      {isLive ? (
        <TeaComposer sessionDate={sessions.current} />
      ) : (
        <div className="card flex items-start gap-3 p-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
            <Lock size={18} />
          </span>
          <div>
            <p className="text-sm font-semibold text-cocoa">The Tea Room is currently locked.</p>
            <p className="text-xs leading-relaxed text-taupe">
              {scheduledLive
                ? 'An admin has locked the room for now — please check back soon.'
                : 'Come back Friday at 11:00 PM sharp with your receipts—the room locks back at 12:00 AM.'}
            </p>
            {!scheduledLive && (
              <p className="mt-1.5 text-[11px] font-semibold text-coral">
                Unlocks in {formatCountdown(Math.max(0, status.opensAt.getTime() - now.getTime()))}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Main feed — tonight's drops (live) or last Friday's drops (read-only) */}
      <section>
        <SectionHeader
          title={isLive ? "Tonight's Drops ☕" : "Last Friday's Drops"}
          subtitle={
            isLive
              ? `${feed.current.length} drops and counting`
              : `${feed.current.length} drops · read-only`
          }
          action={
            <div className="flex items-center gap-1 rounded-full border border-line bg-white p-0.5">
              {(['hot', 'new'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSort(key)}
                  className={cx(
                    'rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-colors',
                    sort === key ? 'bg-coral text-white' : 'text-taupe hover:text-cocoa',
                  )}
                >
                  {key === 'hot' ? 'Hottest Tea' : 'Just Dropped'}
                </button>
              ))}
            </div>
          }
        />

        {feed.current.length === 0 ? (
          <EmptyState
            emoji="☕"
            title={isLive ? 'No tea yet tonight' : 'No drops last Friday'}
            hint={
              isLive
                ? 'Be the first to spill the gist — receipts welcome.'
                : 'Come back Friday at 11:00 PM to drop yours.'
            }
          />
        ) : (
          <div className="space-y-3">
            {feed.current.map((post) => (
              <TeaCard key={post.id} post={post} readOnly={!isLive} />
            ))}
          </div>
        )}
      </section>

      {/* Older receipts from the Friday before — always read-only. */}
      {!isLive && feed.previous.length > 0 && (
        <section>
          <SectionHeader title="The Friday Before" subtitle="Read-only receipts from last week" />
          <div className="space-y-3">
            {feed.previous.map((post) => (
              <TeaCard key={post.id} post={post} readOnly />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
