// ---------------------------------------------------------------------------
// KOKO — Events tab
// Campus events with category filters, one-tap registration and (for admins)
// create/delete controls. Backed by Supabase; empty lists invite the first one.
// ---------------------------------------------------------------------------
import { CalendarDays, Check, MapPin, Plus, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Chip, EmptyState, Modal, SectionHeader } from '../components/ui'
import { formatEventDate } from '../lib/time'
import { formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { CampusEvent } from '../types'

const CATEGORY_STYLES: Record<CampusEvent['category'], string> = {
  Academic: 'bg-coral/10 text-coral',
  Social: 'bg-amber-100 text-amber-700',
  Sports: 'bg-emerald-100 text-emerald-700',
  Faith: 'bg-violet-100 text-violet-700',
  Career: 'bg-sky-100 text-sky-700',
}

const CATEGORIES: CampusEvent['category'][] = ['Academic', 'Social', 'Sports', 'Faith', 'Career']
const FILTERS: ('All' | CampusEvent['category'])[] = ['All', ...CATEGORIES]

const inputCls =
  'w-full rounded-2xl border border-line bg-white p-3 text-sm focus:border-coral focus:outline-none'

/** Create-event modal (any signed-in student or admin). */
function EventComposer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addEvent, user, requireAuth } = useApp()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [location, setLocation] = useState('')
  const [category, setCategory] = useState<CampusEvent['category']>('Academic')
  const [host, setHost] = useState('')
  const [busy, setBusy] = useState(false)

  const valid = title.trim() && startsAt

  const reset = () => {
    setTitle('')
    setDescription('')
    setStartsAt('')
    setLocation('')
    setCategory('Academic')
    setHost('')
    setBusy(false)
  }

  const submit = async () => {
    if (!valid || busy) return
    if (!requireAuth() || !user) return
    setBusy(true)
    try {
      await addEvent({
        title: title.trim(),
        description: description.trim(),
        startsAt: new Date(startsAt).toISOString(),
        location: location.trim() || 'UniAbuja',
        category,
        host: host.trim() || user.name,
      })
      reset()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title="Create an event"
      footer={
        <button onClick={submit} disabled={!valid || busy} className="btn-primary w-full disabled:opacity-40">
          <Plus size={16} /> Publish event
        </button>
      }
    >
      <div className="space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" className={inputCls} />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="What's the event about?"
          className={`${inputCls} resize-none`}
        />
        <div>
          <span className="mb-1 block text-xs font-semibold text-taupe">Starts</span>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={inputCls}
          />
        </div>
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location e.g. Mini Campus Auditorium" className={inputCls} />
        <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Hosted by (optional)" className={inputCls} />
        <div>
          <span className="mb-1 block text-xs font-semibold text-taupe">Category</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
                {c}
              </Chip>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function EventsPage() {
  const { events, toggleEventRegistration, deleteEvent, isAdmin } = useApp()
  const [filter, setFilter] = useState<'All' | CampusEvent['category']>('All')
  const [composerOpen, setComposerOpen] = useState(false)

  const upcoming = useMemo(() => {
    const sorted = [...events].sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    )
    return filter === 'All' ? sorted : sorted.filter((e) => e.category === filter)
  }, [events, filter])

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Campus Events"
        subtitle={`${formatNumber(events.reduce((s, e) => s + e.attendees, 0))} students attending this week`}
        action={
          <button onClick={() => setComposerOpen(true)} className="btn-ghost px-3 py-2 text-xs">
            <Plus size={14} /> Create
          </button>
        }
      />

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {FILTERS.map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f}
          </Chip>
        ))}
      </div>

      {upcoming.length === 0 ? (
        <EmptyState
          emoji="📅"
          title={events.length === 0 ? 'No events yet' : 'No events in this category'}
          hint="Be the first to put a campus event on the calendar."
          action={{ label: 'Create the first event', onClick: () => setComposerOpen(true) }}
        />
      ) : (
        <div className="space-y-3">
          {upcoming.map((event) => (
            <article key={event.id} className="card overflow-hidden">
              {/* Date strip */}
              <div className="flex items-center gap-2 border-b border-line bg-cream/60 px-4 py-2.5">
                <CalendarDays size={15} className="text-coral" />
                <span className="text-xs font-semibold text-cocoa">
                  {formatEventDate(event.startsAt)}
                </span>
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${CATEGORY_STYLES[event.category]}`}
                >
                  {event.category}
                </span>
                {isAdmin && (
                  <button
                    onClick={() => deleteEvent(event.id)}
                    aria-label="Delete event"
                    className="text-taupe/70 hover:text-coral"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div className="p-4">
                <h3 className="font-display text-base font-bold text-cocoa">{event.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-taupe">{event.description}</p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-taupe">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} /> {event.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={12} /> {formatNumber(event.attendees)} going
                  </span>
                  <span>Hosted by {event.host}</span>
                </div>

                <button
                  onClick={() => toggleEventRegistration(event.id)}
                  className={
                    event.isRegistered
                      ? 'btn-ghost mt-4 w-full border-coral/40 text-coral'
                      : 'btn-primary mt-4 w-full'
                  }
                >
                  {event.isRegistered ? (
                    <>
                      <Check size={16} /> Registered — tap to cancel
                    </>
                  ) : (
                    'Register to attend'
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <EventComposer open={composerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  )
}
