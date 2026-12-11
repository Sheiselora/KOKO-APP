// ---------------------------------------------------------------------------
// Coco — interactive poll block
// Tap-to-vote options with live result bars and a voting cutoff countdown.
// ---------------------------------------------------------------------------
import { Check, Clock } from 'lucide-react'
import { useNow } from '../lib/hooks'
import { formatCountdown } from '../lib/time'
import { cx, formatNumber } from '../lib/utils'
import type { Poll } from '../types'

export function PollBlock({ poll, onVote }: { poll: Poll; onVote: (optionId: string) => void }) {
  const now = useNow(1000)
  const totalVotes = poll.options.reduce((sum, o) => sum + o.votes, 0)
  const hasVoted = poll.myVote !== null
  const endsAt = new Date(poll.endsAt).getTime()
  const ended = endsAt <= now.getTime()
  const showResults = hasVoted || ended

  return (
    <div className="mt-3 rounded-2xl border border-line bg-cream/60 p-3">
      <p className="mb-2 font-display text-sm font-bold text-cocoa">{poll.question}</p>

      <div className="space-y-2">
        {poll.options.map((option) => {
          const pct = totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0
          const mine = poll.myVote === option.id
          return (
            <button
              key={option.id}
              type="button"
              disabled={ended}
              onClick={() => onVote(option.id)}
              className={cx(
                'relative w-full overflow-hidden rounded-xl border bg-white px-3 py-2.5 text-left text-sm transition-all',
                mine ? 'border-coral' : 'border-line hover:border-coral/50',
                ended && 'cursor-default',
              )}
            >
              {/* Result fill */}
              {showResults && (
                <span
                  className={cx(
                    'absolute inset-y-0 left-0 -z-0 transition-all duration-500',
                    mine ? 'bg-coral/15' : 'bg-cocoa/5',
                  )}
                  style={{ width: `${pct}%` }}
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-medium text-cocoa">
                  {mine && <Check size={14} className="text-coral" />}
                  {option.label}
                </span>
                {showResults && (
                  <span className={cx('text-xs font-bold', mine ? 'text-coral' : 'text-taupe')}>
                    {pct}%
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-taupe">
        <span>{formatNumber(totalVotes)} votes</span>
        <span className="flex items-center gap-1">
          <Clock size={11} />
          {ended ? 'Poll closed' : `Closes in ${formatCountdown(endsAt - now.getTime())}`}
        </span>
      </div>
    </div>
  )
}
