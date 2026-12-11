// ---------------------------------------------------------------------------
// KOKO — Daily Challenge & Luck tab
// Shows the live Daily Challenge (admins can create/update it) and the Luck
// draw: students can enter, and only admins can spin/crown a winner or remove
// entries. Every write is guarded in the UI and by RLS in Supabase.
// ---------------------------------------------------------------------------
import { Dices, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react'
import { useState } from 'react'
import { ChallengeBanner } from '../components/ChallengeBanner'
import { ChallengeEditorModal } from '../components/ChallengeEditorModal'
import { UploadProofModal } from '../components/UploadProofModal'
import { Avatar, EmptyState, SectionHeader } from '../components/ui'
import { relativeTime } from '../lib/time'
import { useApp } from '../store/AppContext'

export function ChallengePage() {
  const {
    challenge,
    pastChallenges,
    isAdmin,
    user,
    luckEntries,
    enterLuck,
    spinLuckWinner,
    deleteLuckEntry,
  } = useApp()

  const [uploadOpen, setUploadOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const myEntry = luckEntries.find((e) => e.userId === user?.id)
  const winner = luckEntries.find((e) => e.isWinner)

  const submitEntry = async () => {
    setBusy(true)
    try {
      await enterLuck(note.trim())
      setNote('')
    } finally {
      setBusy(false)
    }
  }

  const spinRandom = async () => {
    const pool = luckEntries.filter((e) => !e.isWinner)
    const pool2 = pool.length > 0 ? pool : luckEntries
    if (pool2.length === 0) return
    const pick = pool2[Math.floor(Math.random() * pool2.length)]
    await spinLuckWinner(pick.id)
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Daily Challenge & Luck"
        subtitle="Enter the daily challenge and try your luck in the draw."
        action={
          isAdmin ? (
            <button onClick={() => setEditorOpen(true)} className="btn-ghost py-2 text-xs">
              <Plus size={13} /> {challenge ? 'Edit challenge' : 'New challenge'}
            </button>
          ) : undefined
        }
      />

      {/* Live challenge */}
      {challenge ? (
        <ChallengeBanner challenge={challenge} onJoin={() => setUploadOpen(true)} />
      ) : (
        <EmptyState
          emoji="🏆"
          title="No challenge is live right now"
          hint={isAdmin ? 'Launch today’s Daily Challenge for the whole campus.' : 'Check back soon — a new challenge drops daily.'}
          action={isAdmin ? { label: 'Create today’s challenge', onClick: () => setEditorOpen(true) } : undefined}
        />
      )}

      {/* Luck draw */}
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
              <Dices size={14} className="text-coral" /> Luck Draw
            </p>
            <p className="text-xs text-taupe">{luckEntries.length} student{luckEntries.length === 1 ? '' : 's'} in</p>
          </div>
          {isAdmin && luckEntries.length > 0 && (
            <button onClick={spinRandom} className="btn-primary py-2 text-xs">
              <Sparkles size={14} /> Spin winner
            </button>
          )}
        </div>

        {/* Winner banner */}
        {winner && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-cocoa p-3 text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-coral text-lg">🏆</span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-white/60">Winner</p>
              <p className="truncate font-display font-bold">{winner.user.name}</p>
            </div>
          </div>
        )}

        {/* Student entry */}
        {!myEntry && (
          <div className="mb-3 flex items-center gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a short note (optional)…"
              className="w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
            <button onClick={submitEntry} disabled={busy} className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40">
              <Trophy size={14} /> Enter
            </button>
          </div>
        )}
        {myEntry && (
          <p className="mb-3 rounded-2xl bg-coral/5 px-3 py-2 text-xs font-semibold text-coral">
            🍀 You’re in the draw — good luck!
          </p>
        )}

        {luckEntries.length === 0 ? (
          <p className="py-4 text-center text-sm text-taupe">No entries yet. Be the first to try your luck.</p>
        ) : (
          <ul className="space-y-1.5">
            {luckEntries.map((e) => (
              <li
                key={e.id}
                className={`flex items-center gap-3 rounded-2xl border px-2 py-2 ${
                  e.isWinner ? 'border-coral/40 bg-coral/5' : 'border-transparent'
                }`}
              >
                <Avatar author={e.user} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">
                    {e.user.name} {e.isWinner && '🏆'}
                  </p>
                  <p className="truncate text-xs text-taupe">{e.note || relativeTime(e.createdAt)}</p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => void spinLuckWinner(e.id)}
                      className="rounded-full p-1.5 text-taupe hover:bg-cream hover:text-coral"
                      aria-label="Crown as winner"
                      title="Crown as winner"
                    >
                      <Trophy size={16} />
                    </button>
                    <button
                      onClick={() => void deleteLuckEntry(e.id)}
                      className="rounded-full p-1.5 text-taupe hover:bg-cream hover:text-coral"
                      aria-label="Remove entry"
                      title="Remove entry"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Past challenges */}
      {pastChallenges.length > 0 && (
        <section className="card p-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
            <X size={13} /> Past challenges
          </p>
          <ul className="space-y-2">
            {pastChallenges.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-cocoa">{c.title}</p>
                  <p className="truncate text-xs text-taupe">{c.theme}</p>
                </div>
                <span className="shrink-0 text-xs text-taupe">{c.entries} entries</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <UploadProofModal open={uploadOpen} onClose={() => setUploadOpen(false)} challenge={challenge} />
      <ChallengeEditorModal open={editorOpen} onClose={() => setEditorOpen(false)} />
    </div>
  )
}
