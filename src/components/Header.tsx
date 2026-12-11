// ---------------------------------------------------------------------------
// KOKO — Facebook-style top navigation bar
// Left: logo mark + campus search. Centre: icon tabs. Right: create menu,
// messenger (with unread badge), notifications bell (with unread badge) and
// the account / admin dropdown.
// ---------------------------------------------------------------------------
import {
  Bell,
  CalendarDays,
  Library,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Smile,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { relativeTime } from '../lib/time'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Author } from '../types'
import { DRAWER_ACCOUNT_ITEMS, DRAWER_ITEMS, TOP_TABS, type NavKey } from './nav'
import { Avatar, BrandLogo, OfficialAdminBadge } from './ui'
import { VerifiedBadge } from './VerifiedBadge'

const iconBtn =
  'relative flex h-10 w-10 items-center justify-center rounded-full bg-cream text-cocoa transition-colors hover:bg-line/60'

export function Header({ active, onNavigate }: { active: NavKey; onNavigate: (tab: NavKey) => void }) {
  const {
    user,
    isAdmin,
    branding,
    notifications,
    unreadNotifications,
    unreadMessages,
    markNotificationsRead,
    markNotificationRead,
    signOut,
    searchStudents,
    focusPost,
    posts,
    events,
    courses,
  } = useApp()

  const [menu, setMenu] = useState<null | 'create' | 'messages' | 'bell' | 'account'>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Author[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  // Close any open dropdown / drawer on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null)
        setSearchOpen(false)
        setDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Debounced people search.
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setResults([])
      return
    }
    const timer = window.setTimeout(() => {
      void searchStudents(q).then(setResults)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, searchStudents])

  const quickItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const items: { id: string; kind: NavKey; label: string; sub: string }[] = [
      ...posts
        .filter((p) => p.text.toLowerCase().includes(q))
        .slice(0, 4)
        .map((p) => ({ id: p.id, kind: 'home' as NavKey, label: p.text.slice(0, 60) || 'Post', sub: `Post · ${p.author.name}` })),
      ...events
        .filter((e) => `${e.title} ${e.location}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((e) => ({ id: e.id, kind: 'events' as NavKey, label: e.title, sub: `Event · ${e.location || 'Campus'}` })),
      ...courses
        .filter((c) => `${c.code} ${c.title}`.toLowerCase().includes(q))
        .slice(0, 3)
        .map((c) => ({ id: c.id, kind: 'vault' as NavKey, label: `${c.code} — ${c.title}`, sub: 'Study Vault' })),
    ]
    return items
  }, [query, posts, events, courses])

  const toggle = (which: typeof menu) => setMenu((prev) => (prev === which ? null : which))

  const openBell = () => {
    toggle('bell')
    if (menu !== 'bell') window.setTimeout(() => void markNotificationsRead(), 900)
  }

  const go = (tab: NavKey) => {
    onNavigate(tab)
    setMenu(null)
    setSearchOpen(false)
    setDrawerOpen(false)
    setQuery('')
  }

  const openPost = (id: string) => {
    focusPost(id)
    go('home')
  }

  return (
    <>
      {/* Click-away backdrop for the dropdowns */}
      {menu && <button aria-hidden tabIndex={-1} onClick={() => setMenu(null)} className="fixed inset-0 z-40 cursor-default" />}

      <header className="sticky top-0 z-50 border-b border-line bg-cream/90 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-3 sm:px-4">
          {/* Left — ☰ drawer, logo + search */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              className={iconBtn}
              aria-label="Open navigation menu"
              title="Menu"
            >
              <Menu size={20} />
            </button>

            <button onClick={() => go('home')} className="flex shrink-0 items-center gap-1.5">
              <BrandLogo size={32} className="rounded-xl" />
              <span className="hidden font-display text-2xl font-extrabold tracking-tight text-cocoa sm:block">
                {branding.appName}
              </span>
            </button>

            <div ref={searchRef} className="relative hidden max-w-[240px] flex-1 md:block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
              <input
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSearchOpen(true)
                }}
                placeholder="Search KOKO"
                className="w-full rounded-full border border-line bg-cream py-2 pl-9 pr-8 text-sm text-cocoa placeholder:text-taupe/70 focus:border-coral focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-taupe hover:text-coral"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}

              {/* Search results */}
              {searchOpen && query.trim() && (
                <div className="absolute left-0 top-12 z-50 w-[320px] overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
                  <div className="max-h-[60vh] overflow-y-auto p-2">
                    {results.length > 0 && (
                      <>
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-taupe">Students</p>
                        {results.slice(0, 5).map((s) => (
                          <button
                            key={s.id}
                            onClick={() => go('friends')}
                            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-cream"
                          >
                            <Avatar author={s} size={32} />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-cocoa">{s.name}</span>
                              <span className="block truncate text-xs text-taupe">{s.handle}</span>
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    {quickItems.length > 0 && (
                      <>
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-taupe">Campus</p>
                        {quickItems.map((r) => (
                          <button
                            key={`${r.kind}-${r.id}`}
                            onClick={() => (r.kind === 'home' ? openPost(r.id) : go(r.kind))}
                            className="flex w-full flex-col rounded-xl px-2 py-2 text-left hover:bg-cream"
                          >
                            <span className="truncate text-sm font-semibold text-cocoa">{r.label}</span>
                            <span className="truncate text-xs text-taupe">{r.sub}</span>
                          </button>
                        ))}
                      </>
                    )}
                    {results.length === 0 && quickItems.length === 0 && (
                      <p className="px-3 py-4 text-center text-sm text-taupe">No matches for “{query}”.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Centre — icon tabs (desktop) */}
          <nav className="hidden items-center gap-1 lg:flex">
            {TOP_TABS.map((item) => {
              const Icon = item.icon
              const isActive = item.key === active
              return (
                <button
                  key={item.key}
                  onClick={() => go(item.key)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative flex h-11 w-[88px] items-center justify-center rounded-xl transition-colors ${
                    isActive ? 'text-coral' : 'text-taupe hover:bg-cream'
                  }`}
                >
                  <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                  {isActive && <span className="absolute -bottom-2 h-0.5 w-11 rounded-full bg-coral" />}
                </button>
              )
            })}
          </nav>

          {/* Right cluster */}
          <div className="flex flex-1 items-center justify-end gap-1.5">
            {/* Create */}
            <div className="relative">
              <button onClick={() => toggle('create')} className={iconBtn} aria-label="Create">
                <Plus size={20} />
              </button>
              {menu === 'create' && (
                <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-soft">
                  <p className="px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-taupe">Create</p>
                  <MenuRow icon={<Trophy size={16} />} label="New Daily Challenge" admin onClick={() => go('admin')} hidden={!isAdmin} />
                  <MenuRow icon={<CalendarDays size={16} />} label="New Event" onClick={() => go('events')} />
                  <MenuRow icon={<Smile size={16} />} label="New Meme" onClick={() => go('memes')} />
                  <MenuRow icon={<Library size={16} />} label="Upload Study Material" onClick={() => go('vault')} />
                </div>
              )}
            </div>

            {/* Messenger */}
            <button onClick={() => go('messages')} className={iconBtn} aria-label="Messages">
              <MessageCircle size={20} />
              {unreadMessages > 0 && <Badge count={unreadMessages} />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button onClick={openBell} className={iconBtn} aria-label="Notifications">
                <Bell size={20} />
                {unreadNotifications > 0 && <Badge count={unreadNotifications} />}
              </button>
              {menu === 'bell' && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
                  <p className="border-b border-line px-4 py-2.5 text-sm font-bold text-cocoa">Notifications</p>
                  <ul className="max-h-[60vh] overflow-y-auto">
                    {notifications.length === 0 && (
                      <li className="px-4 py-6 text-center text-sm text-taupe">You’re all caught up.</li>
                    )}
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          onClick={() => {
                            void markNotificationRead(n.id)
                            if (n.link?.includes('/post/')) openPost(n.link.split('/post/')[1])
                            else setMenu(null)
                          }}
                          className={`flex w-full gap-3 border-b border-line/60 px-4 py-3 text-left hover:bg-cream ${
                            !n.read ? 'bg-coral/5' : ''
                          }`}
                        >
                          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-line' : 'bg-coral'}`} />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-cocoa">{n.title}</span>
                            <span className="block truncate text-xs text-taupe">{n.body}</span>
                            <span className="mt-0.5 block text-[11px] text-taupe/80">{relativeTime(n.createdAt)}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Account */}
            <div className="relative">
              <button
                onClick={() => toggle('account')}
                className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-2 hover:bg-cream"
                aria-label="Account menu"
              >
                <Avatar author={user ?? { name: 'KOKO' }} size={30} />
                <span className="hidden max-w-[100px] truncate text-sm font-semibold text-cocoa sm:block">
                  {user?.name ?? 'Account'}
                </span>
                {isAdmin && (
                  <span className="hidden sm:block">
                    <OfficialAdminBadge />
                  </span>
                )}
              </button>
              {menu === 'account' && user && (
                <div className="absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-soft">
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <Avatar author={user} size={38} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-cocoa">{user.name}</p>
                      {isAdmin ? (
                        <span className="mt-0.5 inline-block">
                          <OfficialAdminBadge />
                        </span>
                      ) : (
                        <p className="flex items-center gap-1 truncate text-xs text-taupe">
                          <span className="truncate">{user.handle}</span>
                          <VerifiedBadge stage={user.verificationStage} size="sm" showStage={false} />
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <MenuRow
                    icon={<UserIcon size={16} />}
                    label={isAdmin ? 'Official KOKO Profile' : 'Profile'}
                    onClick={() => go('profile')}
                  />
                  <MenuRow icon={<ShieldCheck size={16} />} label="Admin Panel" onClick={() => go('admin')} hidden={!isAdmin} />
                  <MenuRow
                    icon={<LogOut size={16} />}
                    label="Log Out"
                    onClick={() => {
                      setMenu(null)
                      void signOut()
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ☰ Navigation drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[60]">
          <button
            aria-hidden
            tabIndex={-1}
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 animate-fade-in cursor-default bg-cocoa/40 backdrop-blur-[2px]"
          />
          <aside className="absolute left-0 top-0 flex h-full w-[86%] max-w-[320px] animate-fade-in flex-col overflow-hidden rounded-r-3xl border-r border-line bg-cream shadow-soft">
            <div className="flex items-center gap-3 border-b border-line px-4 py-4">
              <BrandLogo size={40} className="rounded-2xl" />
              <div className="min-w-0">
                <p className="truncate font-display text-xl font-extrabold text-cocoa">{branding.appName}</p>
                <p className="line-clamp-1 truncate text-xs text-taupe">{branding.tagline}</p>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-taupe hover:text-cocoa"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable menu — extra bottom padding keeps the last rows
                ("Settings & Privacy" / Admin Dashboard) clear of the sticky
                account footer. */}
            <div className="no-scrollbar flex-1 overflow-y-auto p-2 pb-24">
              <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">Menu</p>
              {DRAWER_ITEMS.map((item) => {
                const Icon = item.icon
                const isActive = item.key === active
                return (
                  <button
                    key={item.key}
                    onClick={() => go(item.key)}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors',
                      isActive ? 'bg-coral/10 text-coral' : 'text-cocoa hover:bg-white',
                    )}
                  >
                    <Icon size={19} />
                    {item.label}
                  </button>
                )
              })}

              <div className="my-2 h-px bg-line" />
              {DRAWER_ACCOUNT_ITEMS.filter((i) => i.key !== 'admin' || isAdmin).map((item) => {
                const Icon = item.icon
                const isActive = item.key === active
                return (
                  <button
                    key={item.key}
                    onClick={() => go(item.key)}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors',
                      isActive ? 'bg-coral/10 text-coral' : 'text-cocoa hover:bg-white',
                    )}
                  >
                    <Icon size={19} />
                    {item.label}
                    {item.key === 'admin' && (
                      <span className="ml-auto text-[10px] font-bold text-coral">ADMIN</span>
                    )}
                  </button>
                )
              })}
            </div>

            {user && (
              <div className="border-t border-line p-3">
                <div className="mb-2 flex items-center gap-3 px-2 py-1">
                  <Avatar author={user} size={34} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-cocoa">{user.name}</p>
                    {isAdmin ? (
                      <OfficialAdminBadge />
                    ) : (
                      <p className="flex items-center gap-1 truncate text-xs text-taupe">
                        <span className="truncate">{user.handle}</span>
                        <VerifiedBadge stage={user.verificationStage} size="sm" showStage={false} />
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setDrawerOpen(false)
                    void signOut()
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-cocoa hover:bg-white"
                >
                  <LogOut size={18} className="text-taupe" />
                  Log Out
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}

function Badge({ count }: { count: number }) {
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">
      {count > 9 ? '9+' : count}
    </span>
  )
}

function MenuRow({
  icon,
  label,
  onClick,
  hidden,
  admin,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  hidden?: boolean
  admin?: boolean
}) {
  if (hidden) return null
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-cocoa hover:bg-cream"
    >
      <span className="text-taupe">{icon}</span>
      {label}
      {admin && <span className="ml-auto text-[10px] font-bold text-coral">ADMIN</span>}
    </button>
  )
}
