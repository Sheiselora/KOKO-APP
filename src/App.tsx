// ---------------------------------------------------------------------------
// KOKO — root application
// Auth-first: signed-out visitors get the Sign In / Create Account screen;
// signed-in users get the Facebook-style three-column shell (top nav bar,
// left shortcuts sidebar, centre feed, right rail) that collapses to a
// single scrollable column with a bottom navigation bar on mobile.
// ---------------------------------------------------------------------------
import { useEffect, useState } from 'react'
import { BottomNav } from './components/BottomNav'
import { Header } from './components/Header'
import { LeftSidebar } from './components/LeftSidebar'
import { MentionToast } from './components/MentionToast'
import { RightRail } from './components/RightRail'
import type { NavKey } from './components/nav'
import { AdminControlCenterPage } from './pages/AdminControlCenterPage'
import { AuthPage } from './pages/AuthPage'
import { ChallengePage } from './pages/ChallengePage'
import { EventsPage } from './pages/EventsPage'
import { FridayNightPage } from './pages/FridayNightPage'
import { FriendsPage } from './pages/FriendsPage'
import { GroupsPage } from './pages/GroupsPage'
import { HomePage } from './pages/HomePage'
import { MarketplacePage } from './pages/MarketplacePage'
import { MemesPage } from './pages/MemesPage'
import { MessagesPage } from './pages/MessagesPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { ProfilePage } from './pages/ProfilePage'
import { SettingsPage } from './pages/SettingsPage'
import { StudyVaultPage } from './pages/StudyVaultPage'
import { StoryViewer } from './components/StoryViewer'
import { WelcomeToast } from './components/WelcomeToast'
import { useApp } from './store/AppContext'

export default function App() {
  const { ready, user, isAdmin, branding } = useApp()
  const [tab, setTab] = useState<NavKey>('home')

  // Reset scroll position whenever the tab changes.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [tab])

  // Keep the browser tab favicon in lock-step with the live app logo, so an
  // admin-uploaded logo replaces the default mark instantly (no stale icon).
  useEffect(() => {
    const href = branding.logoUrl || '/koko-logo.jpg'
    let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!icon) {
      icon = document.createElement('link')
      icon.rel = 'icon'
      document.head.appendChild(icon)
    }
    // Drop the original jpeg type hint once a custom (png/svg) logo is used.
    if (branding.logoUrl) icon.removeAttribute('type')
    icon.href = href
    document
      .querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')
      ?.setAttribute('href', href)
  }, [branding.logoUrl])

  if (!ready) return <BootSplash />
  if (!user) return <AuthPage />

  return (
    <div className="app-frame">
      <Header active={tab} onNavigate={setTab} />

      {/* Main scroll region. The `pb-*` clears the fixed mobile bottom nav so
          the last card / the Settings "Log Out" button is never overlapped. */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 justify-center gap-6 px-3 pb-24 pt-4 lg:px-6 lg:pb-8">
        {/* Left sidebar — desktop shortcuts */}
        <aside className="hidden w-[264px] shrink-0 lg:block">
          <div className="sticky top-20">
            <LeftSidebar active={tab} onNavigate={setTab} />
          </div>
        </aside>

        {/* Centre column — stories, composer and the live feed */}
        <main className="w-full min-w-0 max-w-[680px] flex-1">
          {tab === 'home' && <HomePage onNavigate={setTab} />}
          {tab === 'challenge' && <ChallengePage />}
          {tab === 'events' && <EventsPage />}
          {tab === 'memes' && <MemesPage />}
          {tab === 'groups' && <GroupsPage />}
          {tab === 'marketplace' && <MarketplacePage onNavigate={setTab} />}
          {tab === 'friday' && <FridayNightPage />}
          {tab === 'vault' && <StudyVaultPage />}
          {tab === 'profile' && <ProfilePage onNavigate={setTab} />}
          {tab === 'friends' && <FriendsPage onNavigate={setTab} />}
          {tab === 'messages' && <MessagesPage />}
          {tab === 'notifications' && <NotificationsPage onNavigate={setTab} />}
          {tab === 'settings' && <SettingsPage onNavigate={setTab} />}
          {tab === 'admin' &&
            (isAdmin ? (
              <AdminControlCenterPage onNavigate={setTab} />
            ) : (
              <NotAuthorized onHome={() => setTab('home')} />
            ))}
        </main>

        {/* Right rail — Daily Challenge & Luck + contacts */}
        <aside className="hidden w-[320px] shrink-0 xl:block">
          <div className="sticky top-20">
            <RightRail onNavigate={setTab} />
          </div>
        </aside>
      </div>

      <BottomNav active={tab} onChange={setTab} />

      {/* Global full-screen 24h story viewer */}
      <StoryViewer onNavigate={setTab} />

      {/* Admin-only live @koko mention alert. */}
      {isAdmin && <MentionToast onNavigate={setTab} />}

      {/* First-login welcome banner for brand-new students (once per account). */}
      <WelcomeToast />
    </div>
  )
}

/** Friendly block shown if a non-admin lands on an admin-only route. */
function NotAuthorized({ onHome }: { onHome: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="text-3xl">🔒</span>
      <p className="mt-1 font-display font-bold text-cocoa">Admins only</p>
      <p className="text-xs text-taupe">This area is restricted to KOKO administrators.</p>
      <button onClick={onHome} className="btn-primary mt-3">
        Back to the feed
      </button>
    </div>
  )
}

/** Branded boot screen shown while the session/profile loads. */
function BootSplash() {
  const { branding } = useApp()
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      <div className="relative h-24 w-24 overflow-hidden rounded-[28px] shadow-soft">
        <img
          src={branding.logoUrl || '/koko-logo.jpg'}
          alt={branding.appName}
          className="h-full w-full object-cover"
        />
        {/* Light-sweep sheen, clipped to the rounded mark. */}
        <span
          aria-hidden="true"
          className="koko-sheen pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(115deg, transparent 25%, rgba(255, 255, 255, 0.45) 50%, transparent 75%)',
          }}
        />
      </div>
    </div>
  )
}
