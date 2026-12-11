// ---------------------------------------------------------------------------
// Coco — small reusable UI primitives
// ---------------------------------------------------------------------------
import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useBodyScrollLock } from '../lib/hooks'
import { cx, initials } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Author, Role } from '../types'

/**
 * The official KOKO brand mark. Renders the bundled logo by default and any
 * admin-uploaded branding image when `src` is supplied.
 */
export function KokoMark({
  size = 40,
  className,
  src = '/koko-logo.jpg',
}: {
  size?: number
  className?: string
  src?: string
}) {
  return (
    <img
      src={src}
      alt="KOKO"
      className={cx('shrink-0 rounded-full object-cover shadow-soft', className)}
      style={{ width: size, height: size }}
    />
  )
}

/**
 * The live app logo (admin controlled). Renders the uploaded branding image
 * when present, otherwise the bundled KOKO logo.
 */
export function BrandLogo({ size = 40, className }: { size?: number; className?: string }) {
  const { branding } = useApp()
  return <KokoMark size={size} className={className} src={branding.logoUrl || undefined} />
}

/** Small "Official Admin" / "Admin" pill shown beside the KOKO identity. */
export function OfficialAdminBadge({ label = 'Official Admin' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-coral">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-coral" aria-hidden />
      {label}
    </span>
  )
}

/** Circular avatar — uses the Storage photo when present, else a gradient + initials. */
export function Avatar({
  author,
  size = 40,
  ring = false,
  story = false,
  onClick,
}: {
  author: Pick<Author, 'name'> & {
    avatarUrl?: string
    avatarGradient?: string
    isAdmin?: boolean
    /** `User` objects expose `role` instead of `isAdmin`; both mark the KOKO admin. */
    role?: Role
  }
  size?: number
  ring?: boolean
  /** Draw the vibrant coral 24h story ring around the avatar. */
  story?: boolean
  onClick?: () => void
}) {
  const { branding } = useApp()
  const baseRing = ring ? 'ring-2 ring-white ring-offset-2 ring-offset-cream' : undefined

  let content: ReactNode
  // Admins render the live branding logo (uploaded in the Admin Dashboard) in
  // place of the fallback coral K — whether they arrive as an `Author` (posts,
  // comments, DMs) or as the signed-in `User` (navbar, drawer, settings card).
  if (author.isAdmin || author.role === 'admin') {
    content = (
      <KokoMark size={size} className={story ? undefined : baseRing} src={branding.logoUrl || undefined} />
    )
  } else if (author.avatarUrl) {
    content = (
      <img
        src={author.avatarUrl}
        alt={author.name}
        className={cx('shrink-0 rounded-full object-cover', story ? undefined : baseRing)}
        style={{ width: size, height: size }}
      />
    )
  } else {
    content = (
      <div
        className={cx(
          'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display font-bold text-white',
          author.avatarGradient ?? 'from-coral to-amber-400',
          story ? undefined : baseRing,
        )}
        style={{ width: size, height: size, fontSize: size * 0.38 }}
        aria-hidden
      >
        {initials(author.name)}
      </div>
    )
  }

  // Active 24h story → a vibrant coral ring hugging the circular avatar.
  if (story) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-coral to-coral p-[2.5px] transition-transform hover:scale-[1.03]"
        style={{ width: size + 9, height: size + 9 }}
        aria-label={`View ${author.name}'s story`}
      >
        <span className="flex items-center justify-center rounded-full bg-cream p-[2px]">{content}</span>
      </button>
    )
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="shrink-0" aria-label={author.name}>
        {content}
      </button>
    )
  }

  return content
}

/** A selectable pill chip. */
export function Chip({
  active,
  children,
  onClick,
  className,
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('chip whitespace-nowrap transition-colors', active && 'chip-active', className)}
    >
      {children}
    </button>
  )
}

/** Centered modal sheet that sits inside the mobile frame. */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  useBodyScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      {/* Backdrop */}
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 animate-fade-in bg-cocoa/40 backdrop-blur-[2px]"
      />
      {/* Panel */}
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[480px] animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-soft sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold text-cocoa">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-cream text-taupe hover:text-cocoa"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line bg-cream/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Section header used at the top of each tab body. */
export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-end justify-between px-1">
      <div>
        <h2 className="text-lg font-bold text-cocoa">{title}</h2>
        {subtitle && <p className="text-xs text-taupe">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/** Empty-state block with an optional create/upload call-to-action. */
export function EmptyState({
  emoji,
  title,
  hint,
  action,
}: {
  emoji: string
  title: string
  hint?: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="card flex flex-col items-center gap-1 px-6 py-10 text-center">
      <span className="text-3xl">{emoji}</span>
      <p className="mt-1 font-display font-bold text-cocoa">{title}</p>
      {hint && <p className="text-xs text-taupe">{hint}</p>}
      {action && (
        <button onClick={action.onClick} className="btn-primary mt-3">
          {action.label}
        </button>
      )}
    </div>
  )
}
