// ---------------------------------------------------------------------------
// KOKO — comment thread
// ---------------------------------------------------------------------------
import { Heart, Send } from 'lucide-react'
import { useMemo, useState } from 'react'
import { relativeTime } from '../lib/time'
import { useApp } from '../store/AppContext'
import type { Comment } from '../types'
import { Avatar, OfficialAdminBadge } from './ui'
import { VerifiedBadge } from './VerifiedBadge'

export function CommentThread({
  comments,
  onAdd,
}: {
  comments: Comment[]
  onAdd: (text: string) => void
}) {
  const { user, requireAuth, openStory } = useApp()
  const [value, setValue] = useState('')

  // Verified commenters (highest stage first) are surfaced at the top of the
  // thread; Array.sort is stable so equal stages keep the chronological order.
  const ordered = useMemo(
    () =>
      [...comments].sort(
        (a, b) => (b.author.verificationStage ?? 0) - (a.author.verificationStage ?? 0),
      ),
    [comments],
  )

  const submit = () => {
    if (!value.trim()) return
    if (!requireAuth()) return
    onAdd(value)
    setValue('')
  }

  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      {ordered.map((comment) => (
        <div key={comment.id} className="flex gap-2.5">
          <Avatar
            author={comment.author}
            size={30}
            story={comment.author.hasStory}
            onClick={comment.author.hasStory ? () => openStory(comment.author.id) : undefined}
          />
          <div className="min-w-0 flex-1">
            <div className="rounded-2xl bg-cream px-3 py-2">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-cocoa">{comment.author.name}</p>
                {comment.author.isAdmin && <OfficialAdminBadge label="Admin" />}
                {!comment.author.isAdmin && (
                  <VerifiedBadge stage={comment.author.verificationStage} size="sm" showStage={false} />
                )}
              </div>
              <p className="text-sm text-cocoa/90">{comment.text}</p>
            </div>
            <div className="mt-1 flex items-center gap-3 pl-1 text-[11px] text-taupe">
              <span>{relativeTime(comment.createdAt)}</span>
              <button className="inline-flex items-center gap-1 font-semibold hover:text-coral">
                <Heart size={11} /> {comment.likes || 'Like'}
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* Composer row */}
      <div className="flex items-center gap-2">
        <Avatar
          author={{ name: user?.name ?? 'You', isAdmin: user?.role === 'admin' }}
          size={30}
        />
        <div className="flex flex-1 items-center gap-1 rounded-full border border-line bg-white pl-3 pr-1">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Add a comment…"
            className="flex-1 bg-transparent py-2 text-sm placeholder:text-taupe/60 focus:outline-none"
          />
          <button
            onClick={submit}
            disabled={!value.trim()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-coral disabled:opacity-40"
            aria-label="Send comment"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
