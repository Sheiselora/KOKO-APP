// ---------------------------------------------------------------------------
// Coco — fixed mobile bottom tab bar (Home · Friends · Groups · Market ·
// Alerts · Profile), Facebook-style. Active tab is highlighted in Coral.
// ---------------------------------------------------------------------------
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import { NAV_ITEMS, type NavKey } from './nav'

export function BottomNav({
  active,
  onChange,
}: {
  active: NavKey
  onChange: (tab: NavKey) => void
}) {
  const { unreadNotifications } = useApp()
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-line bg-white/95 pb-safe backdrop-blur-md lg:hidden">
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${NAV_ITEMS.length}, minmax(0, 1fr))` }}
      >
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === active
          const Icon = item.icon
          const badge = item.key === 'notifications' ? unreadNotifications : 0
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => onChange(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex w-full flex-col items-center gap-0.5 py-2.5"
              >
                <span className="relative">
                  <Icon
                    size={21}
                    strokeWidth={isActive ? 2.4 : 2}
                    className={cx('transition-colors', isActive ? 'text-coral' : 'text-taupe')}
                  />
                  {badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[9px] font-bold text-white">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </span>
                <span
                  className={cx(
                    'w-full truncate px-0.5 text-center text-[10px] font-semibold leading-none transition-colors',
                    isActive ? 'text-coral' : 'text-taupe',
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
