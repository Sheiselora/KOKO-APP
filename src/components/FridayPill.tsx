// ---------------------------------------------------------------------------
// Coco — Friday Night Room live pill
// A real-time badge in the header. Shows a countdown to Friday 23:00 WAT and
// flips to a coral "LIVE NOW" state between 23:00 and 00:00 WAT.
// ---------------------------------------------------------------------------
import { Moon } from 'lucide-react'
import { useNow } from '../lib/hooks'
import { formatCountdown, getFridayRoomStatus } from '../lib/time'
import { cx } from '../lib/utils'

export function FridayPill({ onClick }: { onClick?: () => void }) {
  const now = useNow(1000)
  const status = getFridayRoomStatus(now)
  const isLive = status.state === 'live'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isLive ? 'Friday Night Tea Room is live now' : 'Friday Night Tea Room countdown'}
      className={cx(
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold leading-none transition-colors',
        isLive
          ? 'bg-coral text-white shadow-soft'
          : 'border border-line bg-white text-cocoa hover:bg-cream',
      )}
    >
      {isLive ? (
        <>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          <span className="whitespace-nowrap">LIVE NOW • Closes 12:00 AM</span>
        </>
      ) : (
        <>
          <Moon size={13} className="text-coral" />
          <span className="whitespace-nowrap text-taupe">Fri 11PM</span>
          <span className="text-cocoa">{formatCountdown(status.opensAt.getTime() - now.getTime())}</span>
        </>
      )}
    </button>
  )
}
