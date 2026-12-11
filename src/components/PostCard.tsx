// ---------------------------------------------------------------------------
// Coco — feed post card
// Author header, media, poll, multi-emoji reactions and a Facebook-style
// Like / Comment / Share action bar with live counts.
// ---------------------------------------------------------------------------
import { Award, MapPin, MessageCircle, Share2, Sparkles, Tag, ThumbsUp, VenetianMask } from 'lucide-react'
import { useState } from 'react'
import { CampusLine } from './identity'
import { postStyleClass } from '../lib/appConfig'
import { REACTIONS } from '../lib/reactions'
import { relativeTime } from '../lib/time'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Post } from '../types'
import { CommentThread } from './CommentThread'
import { PollBlock } from './PollBlock'
import { ReactionBar } from './ReactionBar'
import { Avatar, OfficialAdminBadge } from './ui'
import { VerifiedBadge } from './VerifiedBadge'

export function PostCard({ post, highlight }: { post: Post; highlight?: boolean }) {
  const { reactToPost, votePoll, addComment, togglePostLike, sharePost, openStory, isAdmin } = useApp()
  const [showComments, setShowComments] = useState(false)
  const [shared, setShared] = useState(false)

  // "Campus Tea / Confession" posts hide the author from everyone; KOKO Admin
  // keeps a trace line so they can still moderate (strike / remove) the post.
  const anonymous = !!post.isAnonymous && !post.author.isAdmin

  const onShare = async () => {
    const url = `${window.location.origin}/#post-${post.id}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'KOKO', text: `${anonymous ? 'Anonymous Student' : post.author.name} on KOKO: ${post.text}`, url })
      } else {
        await navigator.clipboard.writeText(url)
        setShared(true)
        window.setTimeout(() => setShared(false), 1600)
      }
    } catch {
      /* user cancelled — no-op */
    }
    void sharePost(post.id)
  }

  const commentCount = post.comments.length
  // Text-only posts can be rendered as a tall, centred coloured card.
  const styleClass = !post.imageUrl ? postStyleClass(post.backgroundStyle) : null

  return (
    <article className={`card animate-fade-in p-4 ${highlight ? 'ring-1 ring-coral/40' : ''}`}>
      {/* Header */}
      <div className="flex items-start gap-3">
        {anonymous ? (
          <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-cocoa/10 text-cocoa">
            <VenetianMask size={20} />
          </span>
        ) : (
          <Avatar
            author={post.author}
            size={42}
            story={post.author.hasStory}
            onClick={post.author.hasStory ? () => openStory(post.author.id) : undefined}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate font-bold text-cocoa">
              {anonymous ? 'Anonymous Student' : post.author.name}
            </p>
            {anonymous && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-cocoa/10 px-1.5 py-0.5 text-[10px] font-bold text-cocoa">
                🎭 Campus Tea
              </span>
            )}
            {!anonymous && post.author.isAdmin && <OfficialAdminBadge />}
            {!anonymous && !post.author.isAdmin && (
              <VerifiedBadge stage={post.author.verificationStage} size="sm" />
            )}
            {!anonymous && !post.author.isAdmin && post.author.verificationTier === 'black' && (
              <span
                className="inline-flex items-center gap-0.5 rounded-full bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-[#F2C14E]"
                title={`${post.author.name} is a Black Tier creator`}
              >
                <Sparkles size={10} />
                {(post.author.verificationStage ?? 0) >= 10 ? 'Featured' : 'Boosted Creator'}
              </span>
            )}
            {post.isChallengeEntry && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-coral/10 px-1.5 py-0.5 text-[10px] font-bold text-coral">
                <Award size={10} /> Entry
              </span>
            )}
          </div>
          {anonymous ? (
            <>
              <CampusLine
                nationality={post.author.nationality}
                nationalityCode={post.author.nationalityCode}
                university={post.author.university}
                department={post.author.department}
                className="mt-0.5"
              />
              {isAdmin && (
                <p className="mt-0.5 truncate text-[11px] font-semibold text-coral">
                  Admin view — posted by {post.author.name}
                  {post.author.handle ? ` (@${post.author.handle})` : ''}
                </p>
              )}
            </>
          ) : post.author.isAdmin ? (
            <p className="truncate text-xs text-taupe">Official KOKO account</p>
          ) : (
            <>
              <p className="truncate text-xs text-taupe">
                {post.author.handle}
                {post.author.level ? ` · ${post.author.level}` : ''}
              </p>
              <CampusLine
                nationality={post.author.nationality}
                nationalityCode={post.author.nationalityCode}
                university={post.author.university}
                department={post.author.department}
                className="mt-0.5"
              />
            </>
          )}
          <p className="text-[11px] text-taupe/80">{relativeTime(post.createdAt)}</p>
        </div>
      </div>

      {/* Tags */}
      {(post.location ||
        post.category !== 'General' ||
        post.departmentTag ||
        (post.tags && post.tags.length > 0)) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {post.location && (
            <span className="chip">
              <MapPin size={11} /> {post.location}
            </span>
          )}
          {post.category !== 'General' && (
            <span className="chip border-coral/30 bg-coral/5 text-coral">
              <Tag size={11} /> {post.category}
            </span>
          )}
          {post.departmentTag && <span className="chip">{post.departmentTag}</span>}
          {(post.tags ?? []).map((t) => (
            <span key={t} className="chip">
              <Tag size={11} /> {t}
            </span>
          ))}
        </div>
      )}

      {/* Body — plain text, or a Facebook-style coloured/styled card */}
      {post.text &&
        (styleClass ? (
          <div
            className={`mt-3 flex min-h-[160px] items-center justify-center rounded-2xl px-6 py-8 text-center shadow-soft ${styleClass}`}
          >
            <p className="whitespace-pre-wrap font-display text-xl font-extrabold leading-snug">
              {post.text}
            </p>
          </div>
        ) : (
          <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-cocoa">{post.text}</p>
        ))}

      {/* Media */}
      {post.imageUrl && (
        <img
          src={post.imageUrl}
          alt="Post attachment"
          loading="lazy"
          className="mt-3 w-full rounded-2xl border border-line object-cover"
        />
      )}

      {/* Poll */}
      {post.poll && <PollBlock poll={post.poll} onVote={(optionId) => votePoll(post.id, optionId)} />}

      {/* Reactions */}
      <div className="mt-3">
        <ReactionBar
          defs={REACTIONS}
          reactions={post.reactions}
          myReaction={post.myReaction}
          onReact={(reaction) => reactToPost(post.id, reaction)}
        />
      </div>

      {/* Counts */}
      <div className="mt-3 flex items-center gap-3 border-t border-line pt-2.5 text-xs text-taupe">
        <span>{post.likes} like{post.likes === 1 ? '' : 's'}</span>
        <span className="h-1 w-1 rounded-full bg-line" aria-hidden />
        <span>{commentCount} comment{commentCount === 1 ? '' : 's'}</span>
        <span className="h-1 w-1 rounded-full bg-line" aria-hidden />
        <span>{post.shares} share{post.shares === 1 ? '' : 's'}</span>
        {shared && <span className="ml-auto font-semibold text-coral">Link copied</span>}
      </div>

      {/* Like · Comment · Share */}
      <div className="mt-1.5 grid grid-cols-3 gap-1">
        <button
          onClick={() => void togglePostLike(post.id)}
          className={cx(
            'flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition-colors',
            post.myLike ? 'bg-coral/10 text-coral' : 'text-taupe hover:bg-cream',
          )}
        >
          <ThumbsUp size={17} fill={post.myLike ? 'currentColor' : 'none'} /> Like
        </button>
        <button
          onClick={() => setShowComments((v) => !v)}
          className={cx(
            'flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition-colors',
            showComments ? 'bg-coral/10 text-coral' : 'text-taupe hover:bg-cream',
          )}
        >
          <MessageCircle size={17} /> Comment
        </button>
        <button
          onClick={() => void onShare()}
          className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold text-taupe transition-colors hover:bg-cream"
        >
          <Share2 size={16} /> Share
        </button>
      </div>

      {showComments && <CommentThread comments={post.comments} onAdd={(text) => addComment(post.id, text)} />}
    </article>
  )
}
