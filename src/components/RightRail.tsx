// ---------------------------------------------------------------------------
// KOKO — right rail (desktop)
// The active Daily Challenge & Luck spotlight plus a Contacts list of accepted
// friends (and a shortcut to message the official KOKO Admin account).
// ---------------------------------------------------------------------------
import { MessageCircle, ShieldCheck, Sparkles, Trophy } from 'lucide-react'
import { useNow } from '../lib/hooks'
import { endOfTodayWAT, formatCountdown } from '../lib/time'
import { useApp } from '../store/AppContext'
import type { NavKey } from './nav'
import { Avatar, EmptyState } from './ui'

export function RightRail({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { challenge, luckEntries, friends, adminAccount, openConversation, user, branding } = useApp()
  const now = useNow(1000)
  const remaining = Math.max(0, endOfTodayWAT(now).getTime() - now.getTime())
  const winner = luckEntries.find((e) => e.isWinner)

  const message = async (otherId: string) => {
    await openConversation(otherId)
    onNavigate('messages')
  }

  return (
    <div className="space-y-4">
      {/* Daily Challenge & Luck spotlight */}
      <section className="card overflow-hidden p-0">
        <div className="relative bg-cocoa p-4 text-white">
          <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-coral/30 blur-2xl" />
          <div className="relative flex items-center gap-2">
            <span className="chip border-white/15 bg-white/10 text-white">
              <Sparkles size={12} className="text-coral" /> Daily Challenge &amp; Luck
            </span>
          </div>
          <p className="relative mt-3 font-display text-lg font-extrabold leading-tight">
            {challenge ? challenge.title : 'No challenge is live'}
          </p>
          <p className="relative mt-0.5 truncate text-xs text-white/80">
            {challenge ? challenge.theme : 'Check back soon — a new one drops daily.'}
          </p>
          {challenge && (
            <p className="relative mt-2 text-xs text-white/70">
              Voting closes in <span className="font-bold text-coral">{formatCountdown(remaining)}</span>
            </p>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-taupe">
            <span className="flex items-center gap-1.5">
              <Trophy size={13} className="text-coral" /> {luckEntries.length} in the Luck draw
            </span>
            {winner && <span className="truncate font-semibold text-coral">🏆 {winner.user.name}</span>}
          </div>
          <button onClick={() => onNavigate('challenge')} className="btn-primary mt-3 w-full justify-center py-2 text-xs">
            Open Daily Challenge &amp; Luck
          </button>
        </div>
      </section>

      {/* Contacts / Friends & Admin Support */}
      <section className="card p-4">
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-taupe">Contacts</p>

        {/* Message KOKO Admin */}
        {adminAccount && adminAccount.id !== user?.id && (
          <button
            onClick={() => void message(adminAccount.id)}
            className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-coral/5 px-2 py-2 text-left hover:bg-coral/10"
          >
            <span className="relative">
              <Avatar author={adminAccount} size={36} />
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-coral text-white">
                <ShieldCheck size={11} />
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-cocoa">KOKO Admin</span>
              <span className="block truncate text-xs text-taupe">
                {branding.adminBio || 'Ask for help or send a question'}
              </span>
            </span>
            <MessageCircle size={16} className="text-coral" />
          </button>
        )}

        {friends.length === 0 ? (
          <EmptyState emoji="🤝" title="No friends yet" hint="Find and add classmates from the Friends tab." />
        ) : (
          <ul className="space-y-1">
            {friends.map((f) => (
              <li key={f.id}>
                <button
                  onClick={() => void message(f.other.id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-cream"
                >
                  <Avatar author={f.other} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-cocoa">{f.other.name}</span>
                    <span className="block truncate text-xs text-taupe">{f.other.handle}</span>
                  </span>
                  <MessageCircle size={16} className="text-taupe" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
