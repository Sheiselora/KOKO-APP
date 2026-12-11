// ---------------------------------------------------------------------------
// KOKO — 10-stage verification badge
// ---------------------------------------------------------------------------
// One crisp badge shown next to a verified student's name everywhere (posts,
// comments, profiles, DMs, Marketplace). Stages 1–5 are the Blue Tier (a crisp
// blue check with a subtle "B1"–"B5" stage pill); Stages 6–10 are the premium
// Black Tier (a deep-cocoa + gold/coral badge), with a crown accent at Stage 10
// — the KOKO Icon.
// ---------------------------------------------------------------------------
import { Check, Crown } from 'lucide-react'
import { cx } from '../lib/utils'
import type { VerificationTier } from '../types'

type BadgeSize = 'sm' | 'md' | 'lg'

const SIZES: Record<BadgeSize, { glyph: string; pill: string; icon: number }> = {
  sm: { glyph: 'h-3.5 w-3.5', pill: 'text-[8px] px-1', icon: 9 },
  md: { glyph: 'h-4 w-4', pill: 'text-[9px] px-1', icon: 10 },
  lg: { glyph: 'h-5 w-5', pill: 'text-[10px] px-1.5', icon: 12 },
}

/** Tier implied by a stage (0 → none, 1–5 → blue, 6–10 → black). */
function tierOf(stage: number): VerificationTier {
  if (stage >= 6) return 'black'
  if (stage >= 1) return 'blue'
  return 'none'
}

export interface VerifiedBadgeProps {
  /** 0 = unverified, 1–5 = Blue Tier, 6–10 = Black Tier. Renders nothing at 0. */
  stage?: number | null
  size?: BadgeSize
  /** Show the small B1–B5 / KOKO stage pill next to the check. */
  showStage?: boolean
  className?: string
}

/**
 * A student's verification badge. Returns `null` for Stage 0 (unverified) so
 * callers can drop it straight into a name row without a guard.
 */
export function VerifiedBadge({ stage, size = 'md', showStage = true, className }: VerifiedBadgeProps) {
  const s = Math.max(0, Math.min(10, Math.round(stage ?? 0)))
  const tier = tierOf(s)
  if (tier === 'none') return null

  const dims = SIZES[size]
  const black = tier === 'black'
  const isIcon = s === 10
  const label = isIcon ? 'KOKO Icon · Stage 10' : black ? `Black Tier · Stage ${s}` : `Blue Tier · Stage ${s}`
  const pill = isIcon ? 'KOKO' : `B${s}`

  return (
    <span
      className={cx('inline-flex items-center gap-0.5 align-middle', className)}
      title={`${label} — KOKO verified`}
      aria-label={label}
    >
      <span
        className={cx(
          'relative inline-flex shrink-0 items-center justify-center rounded-full shadow-sm',
          dims.glyph,
          black
            ? 'bg-[#111111] ring-1 ring-[#D4AF37]'
            : 'bg-[#1D9BF0] ring-1 ring-[#1A8CD8]',
        )}
      >
        {isIcon ? (
          <Crown size={dims.icon} className="text-[#F2C14E]" strokeWidth={2.4} />
        ) : (
          <Check
            size={dims.icon}
            className={black ? 'text-[#F2C14E]' : 'text-white'}
            strokeWidth={3.2}
          />
        )}
        {isIcon && (
          <Crown
            size={dims.icon - 2}
            className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-[#F2C14E]"
            strokeWidth={2.6}
          />
        )}
      </span>
      {showStage && (
        <span
          className={cx(
            'rounded-full font-bold uppercase tracking-wide leading-none',
            dims.pill,
            isIcon
              ? 'bg-[#D4AF37] text-[#3B2316] py-0.5'
              : black
                ? 'bg-[#D4AF37]/20 text-[#B8860B] py-0.5'
                : 'bg-[#1D9BF0]/10 text-[#1281C4] py-0.5',
          )}
        >
          {pill}
        </span>
      )}
    </span>
  )
}
