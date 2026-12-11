// ---------------------------------------------------------------------------
// KOKO — Friends tab
// Search classmates, send/accept/decline friend requests and open a DM with
// accepted friends. Students can only message someone once their request is
// accepted (the DM entry point appears only then); admins bypass this rule.
// ---------------------------------------------------------------------------
import { Check, MessageCircle, Search, UserPlus, UserX, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CampusLine, CampusScopeToggle } from '../components/identity'
import { Avatar, EmptyState, SectionHeader } from '../components/ui'
import { VerifiedBadge } from '../components/VerifiedBadge'
import type { NavKey } from '../components/nav'
import { SKILLS, skillEmoji } from '../data/nigeria'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Author, CampusScope, Friendship } from '../types'

export function FriendsPage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const {
    friendships,
    incomingRequests,
    outgoingRequests,
    friends,
    isAdmin,
    user,
    searchStudents,
    discoverStudents,
    discovery,
    sendFriendRequest,
    respondToFriendRequest,
    removeFriendship,
    openConversation,
  } = useApp()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Author[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [campusScope, setCampusScope] = useState<CampusScope>('campus')
  const [skillFilter, setSkillFilter] = useState<string | undefined>(discovery.skill)
  const [discover, setDiscover] = useState<Author[]>([])

  // Seed the skill filter when a skill badge elsewhere kicks off a discovery.
  useEffect(() => {
    if (discovery.skill) setSkillFilter(discovery.skill)
  }, [discovery.skill])

  // Load the pan-African (or campus / country-scoped) student directory.
  useEffect(() => {
    const university = campusScope === 'campus' ? user?.university : undefined
    const nationality = campusScope === 'country' ? user?.nationality : undefined
    let alive = true
    void discoverStudents({
      university: university || undefined,
      nationality: nationality || undefined,
      skill: skillFilter,
    }).then((rows) => {
      if (alive) setDiscover(rows)
    })
    return () => {
      alive = false
    }
  }, [discoverStudents, campusScope, skillFilter, user])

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

  const byOther = useMemo(() => {
    const map = new Map<string, Friendship>()
    friendships.forEach((f) => map.set(f.other.id, f))
    return map
  }, [friendships])

  // Preset skill chips plus whatever custom skill discovery was launched with.
  const skillChips = useMemo(() => {
    const preset = SKILLS.map((s) => ({ label: s.label as string, emoji: s.emoji }))
    if (skillFilter && !preset.some((s) => s.label === skillFilter)) {
      return [{ label: skillFilter, emoji: skillEmoji(skillFilter) }, ...preset]
    }
    return preset
  }, [skillFilter])

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id)
    try {
      await fn()
    } finally {
      setBusyId(null)
    }
  }

  const message = async (otherId: string) => {
    await openConversation(otherId)
    onNavigate('messages')
  }

  return (
    <div className="space-y-5">
      <SectionHeader title="Friends" subtitle="Connect with students on your campus, your country or across Africa." />

      {/* Search */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search students by name, username or department"
          className="w-full rounded-2xl border border-line bg-white py-3 pl-10 pr-4 text-sm focus:border-coral focus:outline-none"
        />
      </div>

      {/* Search results */}
      {query.trim() && (
        <section className="card p-3">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">Results</p>
          {results.length === 0 ? (
            <p className="px-1 py-3 text-sm text-taupe">No students match “{query}”.</p>
          ) : (
            <ul className="space-y-1">
              {results.map((s) => {
                const f = byOther.get(s.id)
                return (
                  <li key={s.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                    <Avatar author={s} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-sm font-semibold text-cocoa">
                        <span className="truncate">{s.name}</span>
                        <VerifiedBadge stage={s.verificationStage} size="sm" showStage={false} />
                      </p>
                      <p className="truncate text-xs text-taupe">
                        {s.handle} · {s.department}
                      </p>
                    </div>
                    {isAdmin || f?.status === 'accepted' ? (
                      <button onClick={() => void message(s.id)} className="btn-primary shrink-0 py-2 text-xs">
                        <MessageCircle size={14} /> Message
                      </button>
                    ) : f?.status === 'pending' && f.outgoing ? (
                      <span className="shrink-0 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-taupe">
                        Pending
                      </span>
                    ) : f?.status === 'pending' && !f.outgoing ? (
                      <button
                        onClick={() => void run(f.id, () => respondToFriendRequest(f.id, 'accepted'))}
                        disabled={busyId === f.id}
                        className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40"
                      >
                        <Check size={14} /> Accept
                      </button>
                    ) : (
                      <button
                        onClick={() => void run(s.id, () => sendFriendRequest(s.id))}
                        disabled={busyId === s.id}
                        className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                      >
                        <UserPlus size={14} /> Add Friend
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {/* Discover students — campus or nationwide, filterable by skill */}
      <section className="card space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="px-1 text-xs font-bold uppercase tracking-wide text-taupe">
            Discover Students
          </p>
          <CampusScopeToggle value={campusScope} onChange={setCampusScope} />
        </div>
        <div className="flex flex-wrap gap-1.5 px-1">
          <button
            type="button"
            onClick={() => setSkillFilter(undefined)}
            className={cx('chip transition-colors', !skillFilter && 'chip-active')}
          >
            All skills
          </button>
          {skillChips.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setSkillFilter(skillFilter === s.label ? undefined : s.label)}
              className={cx('chip transition-colors', skillFilter === s.label && 'chip-active')}
            >
              <span>{s.emoji}</span> {s.label}
            </button>
          ))}
        </div>

        {discover.length === 0 ? (
          <p className="px-1 py-3 text-sm text-taupe">
            {skillFilter
              ? `No students with “${skillFilter}” found here yet.`
              : 'No students to discover here yet.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {discover.map((s) => {
              const f = byOther.get(s.id)
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                  <Avatar author={s} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-semibold text-cocoa">
                      <span className="truncate">{s.name}</span>
                      <VerifiedBadge stage={s.verificationStage} size="sm" showStage={false} />
                    </p>
                    <CampusLine
                      nationality={s.nationality}
                      nationalityCode={s.nationalityCode}
                      university={s.university}
                      department={s.department}
                      className="mt-0.5"
                    />
                  </div>
                  {isAdmin || f?.status === 'accepted' ? (
                    <button onClick={() => void message(s.id)} className="btn-primary shrink-0 py-2 text-xs">
                      <MessageCircle size={14} /> Message
                    </button>
                  ) : f?.status === 'pending' && f.outgoing ? (
                    <span className="shrink-0 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-taupe">
                      Pending
                    </span>
                  ) : f?.status === 'pending' && !f.outgoing ? (
                    <button
                      onClick={() => void run(f.id, () => respondToFriendRequest(f.id, 'accepted'))}
                      disabled={busyId === f.id}
                      className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40"
                    >
                      <Check size={14} /> Accept
                    </button>
                  ) : (
                    <button
                      onClick={() => void run(s.id, () => sendFriendRequest(s.id))}
                      disabled={busyId === s.id}
                      className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                    >
                      <UserPlus size={14} /> Add Friend
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Incoming requests */}
      {incomingRequests.length > 0 && (
        <section className="card p-3">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">
            Friend requests · {incomingRequests.length}
          </p>
          <ul className="space-y-1">
            {incomingRequests.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={f.other} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{f.other.name}</p>
                  <p className="truncate text-xs text-taupe">{f.other.handle}</p>
                </div>
                <button
                  onClick={() => void run(f.id, () => respondToFriendRequest(f.id, 'accepted'))}
                  disabled={busyId === f.id}
                  className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40"
                >
                  <Check size={14} /> Accept
                </button>
                <button
                  onClick={() => void run(f.id, () => respondToFriendRequest(f.id, 'declined'))}
                  disabled={busyId === f.id}
                  className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sent requests */}
      {outgoingRequests.length > 0 && (
        <section className="card p-3">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">Sent requests</p>
          <ul className="space-y-1">
            {outgoingRequests.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={f.other} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{f.other.name}</p>
                  <p className="truncate text-xs text-taupe">Awaiting response</p>
                </div>
                <button
                  onClick={() => void run(f.id, () => removeFriendship(f.id))}
                  disabled={busyId === f.id}
                  className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Friends */}
      <section className="card p-3">
        <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">
          Friends · {friends.length}
        </p>
        {friends.length === 0 ? (
          <EmptyState emoji="🤝" title="No friends yet" hint="Search above to add your first classmate." />
        ) : (
          <ul className="space-y-1">
            {friends.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={f.other} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{f.other.name}</p>
                  <p className="truncate text-xs text-taupe">{f.other.handle}</p>
                </div>
                <button onClick={() => void message(f.other.id)} className="btn-primary shrink-0 py-2 text-xs">
                  <MessageCircle size={14} /> Message
                </button>
                <button
                  onClick={() => void run(f.id, () => removeFriendship(f.id))}
                  className="shrink-0 rounded-full p-2 text-taupe hover:bg-cream hover:text-coral"
                  aria-label={`Remove ${f.other.name}`}
                >
                  <UserX size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
