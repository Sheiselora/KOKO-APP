// ---------------------------------------------------------------------------
// KOKO — Notifications tab
// The full-page version of the bell dropdown: reactions, comments, @koko
// mentions and the automatic "new student joined" admin alerts. New-user
// alerts deep-link straight into the Admin Dashboard directory.
// ---------------------------------------------------------------------------
import { CheckCheck } from 'lucide-react'
import { Avatar, BrandLogo, EmptyState, SectionHeader } from '../components/ui'
import type { AppNotification } from '../types'
import type { NavKey } from '../components/nav'
import { relativeTime } from '../lib/time'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'

export function NotificationsPage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const {
    notifications,
    unreadNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    focusPost,
    focusUser,
  } = useApp()

  const open = (n: AppNotification) => {
    void markNotificationRead(n.id)
    if (n.link?.includes('/admin/user/')) {
      focusUser(n.link.split('/admin/user/')[1])
      onNavigate('admin')
    } else if (n.link?.includes('/post/')) {
      focusPost(n.link.split('/post/')[1])
      onNavigate('home')
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Notifications"
        subtitle={unreadNotifications > 0 ? `${unreadNotifications} unread` : 'You’re all caught up'}
        action={
          notifications.length > 0 ? (
            <button onClick={() => void markAllNotificationsRead()} className="chip">
              <CheckCheck size={12} className="text-coral" /> Mark all read
            </button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          emoji="🔔"
          title="No notifications yet"
          hint="Reactions, comments, @koko mentions and new-student alerts all land here."
        />
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => open(n)}
                className={cx(
                  'card flex w-full items-start gap-3 p-3 text-left transition-colors',
                  !n.read && 'border-coral/30 bg-coral/5',
                )}
              >
                {n.actor ? (
                  <Avatar author={n.actor} size={38} />
                ) : (
                  <BrandLogo size={38} className="rounded-full" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-cocoa">{n.title}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-taupe">{n.body}</span>
                  <span className="mt-1 block text-[11px] text-taupe/80">
                    {relativeTime(n.createdAt)}
                  </span>
                </span>
                {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-coral" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
