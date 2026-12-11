// ---------------------------------------------------------------------------
// KOKO — Home tab
// The centre column: a Stories/Highlights strip, the post composer, the
// spotlight and the live Campus Feed. Everything is backed by Supabase; empty
// collections show a warm call-to-action instead of dummy data.
// ---------------------------------------------------------------------------
import { Moon, Plus, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChallengeBanner } from '../components/ChallengeBanner'
import { ChallengeEditorModal } from '../components/ChallengeEditorModal'
import { Composer } from '../components/Composer'
import { CampusScopeToggle } from '../components/identity'
import { PostCard } from '../components/PostCard'
import { Spotlight } from '../components/Spotlight'
import { StoriesStrip } from '../components/StoriesStrip'
import { UploadProofModal } from '../components/UploadProofModal'
import { Chip, EmptyState } from '../components/ui'
import type { NavKey } from '../components/nav'
import { useNow } from '../lib/hooks'
import { formatCountdown, getFridayRoomStatus } from '../lib/time'
import { useApp } from '../store/AppContext'
import type { CampusScope, CategoryTag, Post } from '../types'

const FILTERS: ('All' | CategoryTag)[] = [
  'All',
  'Challenge Entry',
  'Roommate / Connect',
  'Lost & Found',
  'Hostel & Roommates',
  '#SUGC',
  'General',
]

export function HomePage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { posts, challenge, isAdmin, requireAuth, focusPostId, user } = useApp()
  const [filter, setFilter] = useState<'All' | CategoryTag>('All')
  const [scope, setScope] = useState<CampusScope>('campus')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [challengeOpen, setChallengeOpen] = useState(false)
  const composerRef = useRef<HTMLDivElement>(null)

  const now = useNow(1000)
  const friday = getFridayRoomStatus(now)

  // "My University" narrows the feed to the student's own campus, "My Country"
  // to their country of origin and "All Africa" opens the whole network (KOKO
  // Admin announcements always stay visible).
  const scopedPosts = useMemo(() => {
    if (!user || scope === 'africa') return posts
    if (scope === 'country') {
      return posts.filter(
        (p) => p.author.isAdmin || (p.author.nationalityCode ?? 'NG') === (user.nationalityCode || 'NG'),
      )
    }
    if (!user.university) return posts
    return posts.filter((p) => p.author.isAdmin || p.author.university === user.university)
  }, [posts, scope, user])

  const visiblePosts = useMemo(
    () => (filter === 'All' ? scopedPosts : scopedPosts.filter((p) => p.category === filter)),
    [scopedPosts, filter],
  )

  // Weighted feed ranking: recency (decays with age) + engagement (likes,
  // comments, shares, reactions — logarithmically damped) scaled by the
  // author's `boostMultiplier`. Verified Blue/Black creators therefore surface
  // above unverified posts of equal freshness & engagement. Ties keep the
  // incoming (newest-first) order because Array.sort is stable.
  const rankedPosts = useMemo(() => {
    const ref = Date.now()
    const score = (p: Post) => {
      const hoursAgo = Math.max(0, (ref - new Date(p.createdAt).getTime()) / 3_600_000)
      const recency = 1 / Math.pow(hoursAgo + 2, 0.6)
      const reactions = Object.values(p.reactions ?? {}).reduce((a, b) => a + b, 0)
      const engagement = Math.log1p(
        (p.likes ?? 0) + (p.comments?.length ?? 0) * 2 + (p.shares ?? 0) * 3 + reactions,
      )
      const boost = p.author.isAdmin ? 1 : p.author.boostMultiplier ?? 1
      return (recency * 3 + engagement) * boost
    }
    return [...visiblePosts].sort((a, b) => score(b) - score(a))
  }, [visiblePosts])

  // Jump to (and centre) a post when a notification/@koko toast focuses it.
  useEffect(() => {
    if (!focusPostId) return
    const el = document.getElementById(`post-${focusPostId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focusPostId, visiblePosts])

  const focusComposer = () => {
    if (!requireAuth()) return
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-5">
      {/* Stories / Highlights */}
      <StoriesStrip onAddStory={focusComposer} />

      {/* Daily Challenge banner — or an empty state if none is live. */}
      {challenge ? (
        <ChallengeBanner challenge={challenge} onJoin={() => setUploadOpen(true)} />
      ) : (
        <EmptyState
          emoji="🏆"
          title="No challenge is live right now"
          hint={isAdmin ? 'Launch today’s Daily Challenge for the whole campus.' : 'Check back soon — a new challenge drops daily.'}
          action={isAdmin ? { label: 'Create today’s challenge', onClick: () => setChallengeOpen(true) } : undefined}
        />
      )}

      {isAdmin && challenge && (
        <button onClick={() => setChallengeOpen(true)} className="btn-ghost w-full justify-center py-2 text-xs">
          <Plus size={13} /> Update the Daily Challenge
        </button>
      )}

      {/* Friday Night teaser */}
      <button onClick={() => onNavigate('friday')} className="card flex w-full items-center gap-3 p-3 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cocoa text-white">
          <Moon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-cocoa">
            {friday.state === 'live' ? 'Friday Night Tea Room is LIVE 🔥☕' : 'Friday Night Tea Room'}
          </p>
          <p className="truncate text-xs text-taupe">
            {friday.state === 'live'
              ? 'Drop your receipts before the midnight lock.'
              : `Opens in ${formatCountdown(friday.opensAt.getTime() - now.getTime())} · 11:00 PM WAT`}
          </p>
        </div>
        <Sparkles size={16} className="text-coral" />
      </button>

      <div ref={composerRef}>
        <Composer />
      </div>

      <Spotlight />

      {/* Feed */}
      <section>
        <div className="section-title mb-2 flex flex-wrap items-center justify-between gap-2">
          <span>Live Campus Feed</span>
          <CampusScopeToggle value={scope} onChange={setScope} />
        </div>
        <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f}
            </Chip>
          ))}
        </div>

        {visiblePosts.length === 0 ? (
          <EmptyState
            emoji="📣"
            title={filter === 'All' ? 'The feed is empty' : 'Nothing here yet'}
            hint={
              scope === 'campus'
                ? 'No posts from your university yet — switch to My Country or All Africa, or kick things off yourself.'
                : 'No posts have been shared yet. Kick things off.'
            }
            action={{ label: 'Create the first post', onClick: focusComposer }}
          />
        ) : (
          <div className="space-y-4">
            {rankedPosts.map((post) => (
              <div key={post.id} id={`post-${post.id}`}>
                <PostCard post={post} highlight={post.id === focusPostId || Boolean(post.isChallengeEntry)} />
              </div>
            ))}
          </div>
        )}
      </section>

      <UploadProofModal open={uploadOpen} onClose={() => setUploadOpen(false)} challenge={challenge} />
      <ChallengeEditorModal open={challengeOpen} onClose={() => setChallengeOpen(false)} />
    </div>
  )
}
