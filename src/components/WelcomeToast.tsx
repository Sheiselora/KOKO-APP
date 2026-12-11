// ---------------------------------------------------------------------------
// KOKO — new-student welcome toast
// A warm, non-blocking banner that greets a student by first name the first
// time they land in the app after creating their account. It appears once per
// account (tracked in localStorage) and auto-dismisses after ~5 seconds, with a
// manual close button. The matching persistent row lives in `notifications`.
// ---------------------------------------------------------------------------
import { PartyPopper, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrandLogo } from './ui'
import { useApp } from '../store/AppContext'

const AUTO_DISMISS_MS = 5000

/** localStorage key that remembers a student has already been welcomed. */
const welcomedKey = (userId: string) => `koko:welcomed:${userId}`

export function WelcomeToast() {
  const { user, notifications } = useApp()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!user) return
    const key = welcomedKey(user.id)
    if (localStorage.getItem(key)) return
    // The welcome row is written once, at account creation — so its presence is
    // the perfect "brand-new account" marker (never fires on a returning login).
    const welcomed = notifications.some((n) => n.type === 'system' && n.title.startsWith('Welcome to KOKO'))
    if (!welcomed) return
    localStorage.setItem(key, '1')
    setOpen(true)
  }, [user, notifications])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => setOpen(false), AUTO_DISMISS_MS)
    return () => window.clearTimeout(t)
  }, [open])

  if (!open || !user) return null

  const firstName = user.name.trim().split(/\s+/)[0] || 'there'

  return (
    <div className="fixed right-4 top-20 z-[70] w-[360px] max-w-[calc(100vw-2rem)] animate-slide-up">
      <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
        <div className="flex items-center gap-2 bg-coral px-4 py-2.5 text-white">
          <PartyPopper size={16} />
          <span className="text-sm font-bold">Welcome to KOKO! 🎉</span>
          <button onClick={() => setOpen(false)} className="ml-auto text-white/80 hover:text-white" aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
        <div className="flex items-start gap-3 p-4">
          <BrandLogo size={40} className="mt-0.5 rounded-2xl" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-cocoa">Welcome to KOKO, {firstName}! 🎉</p>
            <p className="mt-1 text-xs leading-snug text-taupe">
              Explore your campus feed, connect with students across Nigeria, and check out today's Daily Challenge.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
