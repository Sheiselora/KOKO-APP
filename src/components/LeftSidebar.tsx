// ---------------------------------------------------------------------------
// KOKO — left shortcuts sidebar (desktop)
// Mirrors the Facebook left rail: the signed-in profile, Friends, Study Vault,
// Events, Daily Challenge & Luck and the Friday Night Tea Room — plus the
// Admin Control Center, which is only shown to administrators.
// ---------------------------------------------------------------------------
import {
  CalendarDays,
  Library,
  Moon,
  ShieldCheck,
  Store,
  Trophy,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { NavKey } from './nav'
import { Avatar } from './ui'

interface Shortcut {
  key: NavKey
  label: string
  icon: LucideIcon
  adminOnly?: boolean
}

const SHORTCUTS: Shortcut[] = [
  { key: 'friends', label: 'Friends', icon: Users },
  { key: 'groups', label: 'Groups', icon: UsersRound },
  { key: 'marketplace', label: 'Marketplace', icon: Store },
  { key: 'vault', label: 'Study Vault', icon: Library },
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'challenge', label: 'Daily Challenge & Luck', icon: Trophy },
  { key: 'friday', label: 'Friday Night Tea Room', icon: Moon },
  { key: 'admin', label: 'Admin Control Center', icon: ShieldCheck, adminOnly: true },
]

export function LeftSidebar({
  active,
  onNavigate,
}: {
  active: NavKey
  onNavigate: (tab: NavKey) => void
}) {
  const { user, isAdmin, incomingRequests, unreadMessages } = useApp()
  if (!user) return null

  const badgeFor = (key: NavKey): number => {
    if (key === 'friends') return incomingRequests.length
    if (key === 'messages') return unreadMessages
    return 0
  }

  return (
    <nav className="space-y-1">
      {/* Signed-in profile shortcut */}
      <button
        onClick={() => onNavigate('profile')}
        className={cx(
          'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-colors',
          active === 'profile' ? 'bg-coral/10 text-coral' : 'text-cocoa hover:bg-cream',
        )}
      >
        <Avatar author={user} size={32} />
        <span className="flex-1 truncate">{user.name}</span>
      </button>

      {SHORTCUTS.filter((s) => !s.adminOnly || isAdmin).map((s) => {
        const Icon = s.icon
        const badge = badgeFor(s.key)
        const isActive = active === s.key
        return (
          <button
            key={s.key}
            onClick={() => onNavigate(s.key)}
            className={cx(
              'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-colors',
              isActive ? 'bg-coral/10 text-coral' : 'text-cocoa hover:bg-cream',
            )}
          >
            <span
              className={cx(
                'flex h-9 w-9 items-center justify-center rounded-xl',
                isActive ? 'bg-coral text-white' : 'bg-cream text-taupe',
              )}
            >
              <Icon size={18} />
            </span>
            <span className="flex-1 truncate">{s.label}</span>
            {badge > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-coral px-1.5 text-[11px] font-bold text-white">
                {badge > 9 ? '9+' : badge}
              </span>
            )}
          </button>
        )
      })}

      <div className="px-3 pt-3 text-[11px] leading-relaxed text-taupe/80">
        KOKO · University of Abuja campus life 🐨
      </div>
    </nav>
  )
}
