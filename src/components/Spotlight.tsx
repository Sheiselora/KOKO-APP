// ---------------------------------------------------------------------------
// Coco — Daily & Department Spotlight
// Surfaces the day's most-loved entry and a department leaderboard.
// ---------------------------------------------------------------------------
import { Crown, TrendingUp } from 'lucide-react'
import { useMemo } from 'react'
import { totalReactions } from '../lib/reactions'
import { formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import { Avatar } from './ui'

export function Spotlight() {
  const { posts } = useApp()

  const { topPost, leaderboard } = useMemo(() => {
    const sorted = [...posts].sort((a, b) => totalReactions(b.reactions) - totalReactions(a.reactions))
    const top = sorted[0]

    // Aggregate challenge entries by department.
    const counts = new Map<string, { entries: number; reactions: number }>()
    posts
      .filter((p) => p.isChallengeEntry && p.departmentTag)
      .forEach((p) => {
        const key = p.departmentTag as string
        const current = counts.get(key) ?? { entries: 0, reactions: 0 }
        counts.set(key, {
          entries: current.entries + 1,
          reactions: current.reactions + totalReactions(p.reactions),
        })
      })

    const board = [...counts.entries()]
      .map(([department, v]) => ({ department, ...v }))
      .sort((a, b) => b.reactions - a.reactions || b.entries - a.entries)
      .slice(0, 5)

    return { topPost: top, leaderboard: board }
  }, [posts])

  return (
    <section className="space-y-3">
      <div className="section-title">
        <span>Spotlight</span>
        <span className="flex items-center gap-1 text-[11px] normal-case text-taupe">
          <TrendingUp size={12} className="text-coral" /> Today
        </span>
      </div>

      {/* Daily spotlight — most-loved entry */}
      {topPost && (
        <div className="card flex items-center gap-3 overflow-hidden p-3">
          <div className="relative">
            <Avatar author={topPost.author} size={46} ring />
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-coral text-white shadow">
              <Crown size={12} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-coral">
              Top entry of the day
            </p>
            <p className="truncate text-sm font-semibold text-cocoa">{topPost.author.name}</p>
            <p className="truncate text-xs text-taupe">{topPost.text}</p>
          </div>
          <div className="shrink-0 text-center">
            <p className="font-display text-lg font-extrabold text-cocoa">
              {formatNumber(totalReactions(topPost.reactions))}
            </p>
            <p className="text-[10px] text-taupe">reactions</p>
          </div>
        </div>
      )}

      {/* Department leaderboard */}
      <div className="card p-4">
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-taupe">
          Department Spotlight
        </p>
        <ul className="space-y-2.5">
          {leaderboard.map((row, i) => {
            const max = leaderboard[0]?.reactions || 1
            const pct = Math.round((row.reactions / max) * 100)
            return (
              <li key={row.department} className="flex items-center gap-3">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    i === 0 ? 'bg-coral text-white' : 'bg-cream text-taupe'
                  }`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="truncate text-sm font-semibold text-cocoa">{row.department}</span>
                    <span className="text-xs text-taupe">{row.entries} entries</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-cream">
                    <div
                      className="h-full rounded-full bg-coral/70"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
