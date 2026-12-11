// ---------------------------------------------------------------------------
// KOKO — live @koko mention toast (admin)
// Pops the instant a student mentions @koko in a post or comment. The admin
// can jump straight to the post to reply publicly, or DM the student privately.
// The notification rows themselves arrive live from Supabase Realtime.
// ---------------------------------------------------------------------------
import { AtSign, MessageCircle, X } from 'lucide-react'
import { useState } from 'react'
import { relativeTime } from '../lib/time'
import { useApp } from '../store/AppContext'
import type { NavKey } from './nav'
import { Avatar } from './ui'

export function MentionToast({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { unreadMentions, markNotificationRead, focusPost, openConversation } = useApp()
  const [dismissed, setDismissed] = useState<string[]>([])

  const mention = unreadMentions.find((m) => !dismissed.includes(m.id))
  if (!mention) return null

  const dismiss = () => setDismissed((prev) => [...prev, mention.id])

  const viewPost = async () => {
    await markNotificationRead(mention.id)
    const id = mention.link?.includes('/post/') ? mention.link.split('/post/')[1] : null
    if (id) focusPost(id)
    onNavigate('home')
    dismiss()
  }

  const messageStudent = async () => {
    await markNotificationRead(mention.id)
    if (mention.actor) {
      await openConversation(mention.actor.id)
      onNavigate('messages')
    }
    dismiss()
  }

  return (
    <div className="fixed bottom-24 right-4 z-[60] w-[330px] max-w-[calc(100vw-2rem)] animate-slide-up lg:bottom-6">
      <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
        <div className="flex items-center gap-2 bg-coral px-4 py-2.5 text-white">
          <AtSign size={16} />
          <span className="text-sm font-bold">New @koko mention</span>
          <button onClick={dismiss} className="ml-auto text-white/80 hover:text-white" aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
        <div className="p-4">
          <div className="flex items-center gap-3">
            {mention.actor && <Avatar author={mention.actor} size={36} />}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-cocoa">{mention.actor?.name ?? 'A student'}</p>
              <p className="text-[11px] text-taupe">{relativeTime(mention.createdAt)}</p>
            </div>
          </div>
          <p className="mt-2 line-clamp-3 text-sm text-cocoa">{mention.body}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={viewPost} className="btn-primary flex-1 justify-center py-2 text-xs">
              View &amp; reply
            </button>
            {mention.actor && (
              <button onClick={messageStudent} className="btn-ghost flex-1 justify-center py-2 text-xs">
                <MessageCircle size={14} /> Message
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
