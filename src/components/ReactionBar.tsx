// ---------------------------------------------------------------------------
// Coco — reaction bar
// Renders a set of emoji reactions (feed reactions or Tea Room reactions) with
// live counters. One reaction per user; tapping the active one removes it.
// ---------------------------------------------------------------------------
import type { ReactionDef } from '../lib/reactions'
import { cx } from '../lib/utils'

export function ReactionBar<T extends string>({
  defs,
  reactions,
  myReaction,
  onReact,
  tone = 'coral',
}: {
  defs: ReactionDef<T>[]
  reactions: Record<T, number>
  myReaction: T | null
  onReact: (reaction: T) => void
  /** `coral` for the default feed, `tea` for the Friday Night warm accent. */
  tone?: 'coral' | 'tea'
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
      {defs.map((reaction) => {
        const count = reactions[reaction.key]
        const active = myReaction === reaction.key
        return (
          <button
            key={reaction.key}
            type="button"
            onClick={() => onReact(reaction.key)}
            aria-pressed={active}
            aria-label={`${reaction.label}${count ? `, ${count}` : ''}`}
            className={cx(
              'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-95',
              active
                ? tone === 'tea'
                  ? 'border-amber-500 bg-amber-500/10 text-amber-700'
                  : 'border-coral bg-coral/10 text-coral'
                : 'border-line bg-white text-taupe hover:border-coral/40',
            )}
          >
            <span className={cx('text-sm leading-none', active && 'animate-pop')}>
              {reaction.emoji}
            </span>
            {count > 0 && <span>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
