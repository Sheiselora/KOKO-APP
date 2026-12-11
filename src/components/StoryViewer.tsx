// ---------------------------------------------------------------------------
// KOKO — full-screen 24h Story viewer
// Opens whenever an avatar with an active coral story ring is tapped. Shows the
// author's live stories with tap-to-advance, and offers a "view profile vs.
// view story" choice from the header menu (plus delete for your own story).
// ---------------------------------------------------------------------------
import { Ellipsis, Play, Trash2, User as UserIcon, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useBodyScrollLock } from '../lib/hooks'
import { relativeTime } from '../lib/time'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { NavKey } from './nav'
import { Avatar } from './ui'

export function StoryViewer({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { stories, activeStoryAuthorId, openStory, deleteStory, user, focusUser } = useApp()

  const group = useMemo(
    () => stories.find((g) => g.author.id === activeStoryAuthorId) ?? null,
    [stories, activeStoryAuthorId],
  )
  const count = group?.stories.length ?? 0
  const [index, setIndex] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  useBodyScrollLock(!!group)

  // Reset position whenever a different author's story opens.
  useEffect(() => {
    setIndex(0)
    setMenuOpen(false)
  }, [activeStoryAuthorId])

  // Auto-advance the current story every 5 seconds.
  useEffect(() => {
    if (!group || count <= 1) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), 5000)
    return () => window.clearTimeout(timer)
  }, [group, count, index])

  // Keyboard controls: Esc closes, arrows move between stories.
  useEffect(() => {
    if (!group) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openStory(null)
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, count - 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [group, count, openStory])

  if (!group || count === 0) return null
  const story = group.stories[Math.min(index, count - 1)]

  /** "View profile vs. view story" — leave the viewer and jump to the profile. */
  const goProfile = () => {
    const isMe = group.author.id === user?.id
    openStory(null)
    if (isMe) {
      onNavigate('profile')
    } else {
      focusUser(group.author.id)
      onNavigate('friends')
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-cocoa/95">
      <div className="relative flex h-full w-full max-w-[440px] flex-col overflow-hidden sm:h-[92vh] sm:rounded-3xl">
        {/* Media */}
        {story.mediaUrl ? (
          story.mediaType === 'video' ? (
            <video
              src={story.mediaUrl}
              autoPlay
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              src={story.mediaUrl}
              alt={story.caption || `${group.author.name}'s story`}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-coral to-amber-400" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-cocoa/60 via-transparent to-cocoa/75" />

        {/* Tap zones — previous / next */}
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          className="absolute inset-y-0 left-0 z-0 w-1/3 cursor-default"
          aria-label="Previous story"
        />
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(i + 1, count - 1))}
          className="absolute inset-y-0 right-0 z-0 w-1/3 cursor-default"
          aria-label="Next story"
        />

        {/* Progress bars */}
        <div className="relative z-10 flex gap-1 px-3 pt-3">
          {group.stories.map((s, i) => (
            <span key={s.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                className={cx('block h-full rounded-full bg-white', i <= index ? 'w-full' : 'w-0')}
              />
            </span>
          ))}
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-center gap-3 px-4 pt-3">
          <Avatar author={group.author} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">
              {group.author.name}
              {group.author.id === user?.id && ' · You'}
            </p>
            <p className="truncate text-xs text-white/80">{relativeTime(story.createdAt)}</p>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
            aria-label="Story options"
          >
            <Ellipsis size={20} />
          </button>
          <button
            type="button"
            onClick={() => openStory(null)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/15"
            aria-label="Close story"
          >
            <X size={20} />
          </button>

          {/* view profile vs. view story */}
          {menuOpen && (
            <div className="absolute right-3 top-16 z-20 w-48 overflow-hidden rounded-2xl border border-white/10 bg-cocoa/95 p-1.5 text-white shadow-soft">
              <button
                type="button"
                onClick={goProfile}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10"
              >
                <UserIcon size={15} /> View profile
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-white/10"
              >
                <Play size={15} /> View story
              </button>
              {story.mine && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    void deleteStory(story.id)
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-coral hover:bg-white/10"
                >
                  <Trash2 size={15} /> Delete story
                </button>
              )}
            </div>
          )}
        </div>

        {/* Caption */}
        {story.caption && (
          <div className="relative z-10 mt-auto px-4 pb-6">
            <p className="rounded-2xl bg-cocoa/60 px-3 py-2 text-sm text-white">{story.caption}</p>
          </div>
        )}
      </div>
    </div>
  )
}
