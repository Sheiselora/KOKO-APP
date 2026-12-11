// ---------------------------------------------------------------------------
// Coco — time helpers
// All "wall clock" logic is anchored to West Africa Time (WAT, UTC+1) so the
// Friday Night Room and the end-of-day challenge cutoffs are correct no matter
// which timezone the browser happens to be in.
// ---------------------------------------------------------------------------

const WAT_OFFSET_MS = 60 * 60 * 1000 // UTC+1
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/** Friday at 23:00 WAT — the moment the Friday Night Room opens. */
export const FRIDAY_ROOM_HOUR = 23

/**
 * Convert a WAT wall-clock moment into a real UTC `Date` instant.
 * `Date.UTC` gracefully rolls over out-of-range day/hour values.
 */
function watToInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
  second = 0,
): Date {
  return new Date(Date.UTC(year, month, day, hour, minute, second) - WAT_OFFSET_MS)
}

/** A Date whose UTC getters return the WAT wall-clock values for `instant`. */
function watViews(instant: Date): Date {
  return new Date(instant.getTime() + WAT_OFFSET_MS)
}

/** The most recent Friday 23:00 WAT at or before `now`. */
function lastFridayStart(now: Date): Date {
  const w = watViews(now)
  const dow = w.getUTCDay() // 0 = Sunday … 5 = Friday
  const delta = (dow - 5 + 7) % 7
  let start = watToInstant(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() - delta, FRIDAY_ROOM_HOUR)
  // If "this Friday" is still in the future, step back a week.
  if (start.getTime() > now.getTime()) start = new Date(start.getTime() - 7 * DAY_MS)
  return start
}

export interface FridayRoomStatus {
  /** `live` while the room is open, otherwise `countdown` to the next opening. */
  state: 'live' | 'countdown'
  /** When the current/next session opens (23:00 WAT Friday). */
  opensAt: Date
  /** When the live session closes (00:00 WAT Saturday) — only meaningful when live. */
  closesAt: Date
}

/** Compute the current Friday Night Room status for a given moment. */
export function getFridayRoomStatus(now: Date = new Date()): FridayRoomStatus {
  const lastStart = lastFridayStart(now)
  const closesAt = new Date(lastStart.getTime() + HOUR_MS)
  if (now.getTime() >= lastStart.getTime() && now.getTime() < closesAt.getTime()) {
    return { state: 'live', opensAt: lastStart, closesAt }
  }
  const opensAt = new Date(lastStart.getTime() + 7 * DAY_MS)
  return { state: 'countdown', opensAt, closesAt: new Date(opensAt.getTime() + HOUR_MS) }
}

/** End of "today" in WAT (23:59:59) — used as the daily-challenge voting cutoff. */
export function endOfTodayWAT(now: Date = new Date()): Date {
  const w = watViews(now)
  return watToInstant(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate(), 23, 59, 59)
}

export interface Duration {
  days: number
  hours: number
  minutes: number
  seconds: number
  total: number
}

/** Break a millisecond delta into days/hours/minutes/seconds. */
export function toDuration(ms: number): Duration {
  const clamped = Math.max(0, ms)
  return {
    days: Math.floor(clamped / DAY_MS),
    hours: Math.floor((clamped % DAY_MS) / HOUR_MS),
    minutes: Math.floor((clamped % HOUR_MS) / 60000),
    seconds: Math.floor((clamped % 60000) / 1000),
    total: clamped,
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Compact "3d 4h 12m" or "4h 12m 05s" countdown label. */
export function formatCountdown(ms: number, compact = false): string {
  const d = toDuration(ms)
  if (d.days > 0) return `${d.days}d ${d.hours}h ${pad(d.minutes)}m`
  if (compact) return `${d.hours}h ${pad(d.minutes)}m ${pad(d.seconds)}s`
  return `${d.hours}h ${pad(d.minutes)}m ${pad(d.seconds)}s`
}

/** "Fri · 11:00 PM" style label for the Friday Room. */
export function formatFridayLabel(date: Date): string {
  const w = watViews(date)
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const hour12 = ((w.getUTCHours() + 11) % 12) + 1
  const ampm = w.getUTCHours() >= 12 ? 'PM' : 'AM'
  return `${days[w.getUTCDay()]} · ${hour12}:${pad(w.getUTCMinutes())} ${ampm}`
}

/** Human relative time ("just now", "5m", "3h", "2d", "Mar 4"). */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime()
  const diff = now.getTime() - then
  if (diff < 0) return 'scheduled'
  const s = Math.floor(diff / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** "Mon, 12 May · 2:00 PM" style label for events. */
export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Format an instant as the WAT calendar date `YYYY-MM-DD` (used for sessions). */
export function sessionDateOf(date: Date): string {
  const w = watViews(date)
  return `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`
}

export interface FridaySessions {
  /** Whether the Tea Room is open right now (Fri 23:00 – 00:00 WAT). */
  isLive: boolean
  /** Session date of the most recent (or currently live) Friday. */
  current: string
  /** The Friday before `current`. */
  previous: string
  /** Two Fridays before `current`. */
  older: string
}

/** Resolve the relevant Friday Tea Room sessions for a given moment. */
export function fridaySessionDates(now: Date = new Date()): FridaySessions {
  const status = getFridayRoomStatus(now)
  const live = status.state === 'live'
  // When live this is today's Friday; otherwise it is the last completed Friday.
  const currentStart = live ? status.opensAt : new Date(status.opensAt.getTime() - 7 * DAY_MS)
  return {
    isLive: live,
    current: sessionDateOf(currentStart),
    previous: sessionDateOf(new Date(currentStart.getTime() - 7 * DAY_MS)),
    older: sessionDateOf(new Date(currentStart.getTime() - 14 * DAY_MS)),
  }
}

/** "This Friday" for the current session, otherwise a short date label. */
export function sessionLabel(dateStr: string, isCurrent: boolean): string {
  if (isCurrent) return 'This Friday'
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, (m ?? 1) - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
