// ---------------------------------------------------------------------------
// Coco — Featured Daily Challenge banner
// A cocoa-brown card with coral accents pinned to the top of the Home feed.
// Shows today's theme, the end-of-day voting cutoff timer and the CTA.
// ---------------------------------------------------------------------------
import { CalendarClock, Flame, Sparkles, Users } from 'lucide-react'
import { useNow } from '../lib/hooks'
import { endOfTodayWAT, formatCountdown, toDuration } from '../lib/time'
import { formatNumber } from '../lib/utils'
import type { Challenge } from '../types'

export function ChallengeBanner({
  challenge,
  onJoin,
}: {
  challenge: Challenge
  onJoin: () => void
}) {
  const now = useNow(1000)
  // Voting closes at the end of the day (23:59 WAT).
  const cutoff = endOfTodayWAT(now)
  const remaining = cutoff.getTime() - now.getTime()
  const d = toDuration(remaining)
  const closingSoon = d.total < 3 * 60 * 60 * 1000

  return (
    <section className="relative overflow-hidden rounded-3xl bg-cocoa p-5 text-white shadow-soft">
      {/* Warm coral glow */}
      <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-coral/40 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-coral/20 blur-3xl" />

      <div className="relative">
        <div className="flex items-center gap-2">
          <span className="chip border-white/15 bg-white/10 text-white">
            <Sparkles size={12} className="text-coral" /> Daily Challenge
          </span>
          <span className="chip border-white/15 bg-white/10 text-white">
            <Users size={12} className="text-coral" /> {formatNumber(challenge.participants)} in
          </span>
        </div>

        <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight">
          {challenge.title}
        </h2>
        <p className="mt-1 text-sm text-white/85">{challenge.theme}</p>
        <p className="mt-2 text-xs leading-relaxed text-white/70">{challenge.description}</p>

        {/* Countdown + CTA */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <CalendarClock size={18} className="text-coral" />
            <div className="leading-tight">
              <p className="text-[11px] uppercase tracking-wide text-white/60">
                Voting closes
              </p>
              <p className={`font-display text-base font-bold ${closingSoon ? 'text-coral' : 'text-white'}`}>
                {formatCountdown(remaining)}
              </p>
            </div>
          </div>
          <button onClick={onJoin} className="btn-primary shrink-0">
            <Flame size={16} /> Join &amp; Upload Proof
          </button>
        </div>

        <p className="mt-2 text-center text-[11px] text-white/60">
          {formatNumber(challenge.entries)} entries today · most-loved wins the badge 🏅
        </p>
      </div>
    </section>
  )
}
