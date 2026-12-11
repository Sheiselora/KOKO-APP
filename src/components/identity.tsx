// ---------------------------------------------------------------------------
// KOKO — pan-African identity primitives
// ---------------------------------------------------------------------------
// Small, reusable building blocks for the "one platform, every African
// university" upgrade: the nationality flag badge, searchable combo selects
// (university / department), the country picker, a country-aware university
// picker, the multi-select skills picker + badges, a campus-metadata line and
// the My University / My Country / All Africa scope toggle. All of them stick to
// the cream / cocoa / coral palette.
// ---------------------------------------------------------------------------
import { Check, ChevronDown, GraduationCap, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  COUNTRIES,
  SKILLS,
  flagEmoji,
  skillEmoji,
  universitiesForCountry,
  type Country,
} from '../data/nigeria'
import { cx } from '../lib/utils'
import type { CampusScope } from '../types'

/** Renders a country flag emoji inside a soft cream disc. */
export function FlagBadge({
  code,
  name,
  size = 'md',
}: {
  code?: string
  name?: string
  size?: 'sm' | 'md'
}) {
  return (
    <span
      title={name}
      aria-label={name ? `${name} flag` : 'Country flag'}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-cream leading-none',
        size === 'sm' ? 'h-5 w-5 text-[13px]' : 'h-6 w-6 text-base',
      )}
    >
      {flagEmoji(code)}
    </span>
  )
}

/** A searchable single-select dropdown with an alphabetised option list. */
export function ComboSelect({
  value,
  onChange,
  options,
  placeholder = 'Search…',
  icon,
  customLabel,
}: {
  value: string
  onChange: (value: string) => void
  options: string[]
  placeholder?: string
  icon?: ReactNode
  /** When set, a "use what I typed" row is offered, e.g. "Other / Add University". */
  customLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(value)
  const wrapRef = useRef<HTMLDivElement>(null)

  // Keep the input text in sync when the selection changes from the outside.
  useEffect(() => setQuery(value), [value])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(
    () => (q ? options.filter((o) => o.toLowerCase().includes(q)) : options).slice(0, 60),
    [options, q],
  )
  const exact = options.some((o) => o.toLowerCase() === q)
  const showCustom = Boolean(customLabel) && q.length > 0 && !exact

  const pick = (next: string) => {
    onChange(next)
    setQuery(next)
    setOpen(false)
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe">
            {icon}
          </span>
        )}
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className={cx(
            'w-full rounded-2xl border border-line bg-white py-3 pr-9 text-sm focus:border-coral focus:outline-none',
            icon ? 'pl-10' : 'pl-4',
          )}
        />
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-taupe"
        />
      </div>
      {open && (
        <div className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-2xl border border-line bg-white p-1 shadow-soft">
          {showCustom && (
            <button
              type="button"
              onClick={() => pick(query.trim())}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-coral hover:bg-coral/10"
            >
              <Sparkles size={14} /> {customLabel}: “{query.trim()}”
            </button>
          )}
          {filtered.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => pick(o)}
              className={cx(
                'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm',
                o === value ? 'bg-coral/10 font-semibold text-coral' : 'text-cocoa hover:bg-cream',
              )}
            >
              <span className="truncate">{o}</span>
              {o === value && <Check size={14} className="shrink-0" />}
            </button>
          ))}
          {filtered.length === 0 && !showCustom && (
            <p className="px-3 py-2 text-sm text-taupe">No matches — type to add your own.</p>
          )}
        </div>
      )}
    </div>
  )
}

/** Nationality picker with a live flag preview; defaults to Nigeria 🇳🇬. */
export function CountryPicker({
  value,
  onChange,
}: {
  value: Country
  onChange: (country: Country) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const q = query.trim().toLowerCase()
  const list = q ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(q)) : COUNTRIES

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left text-sm focus:border-coral focus:outline-none"
      >
        <FlagBadge code={value.code} name={value.name} />
        <span className="min-w-0 flex-1 truncate font-semibold text-cocoa">{value.name}</span>
        <ChevronDown size={16} className="shrink-0 text-taupe" />
      </button>
      {open && (
        <div className="absolute z-30 mt-1.5 w-full rounded-2xl border border-line bg-white p-2 shadow-soft">
          <div className="relative mb-1">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country…"
              className="w-full rounded-xl border border-line bg-cream/40 py-2 pl-9 pr-3 text-sm focus:border-coral focus:outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {list.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  onChange(c)
                  setOpen(false)
                  setQuery('')
                }}
                className={cx(
                  'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm',
                  c.code === value.code
                    ? 'bg-coral/10 font-semibold text-coral'
                    : 'text-cocoa hover:bg-cream',
                )}
              >
                <FlagBadge code={c.code} name={c.name} size="sm" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                {c.code === value.code && <Check size={14} className="shrink-0" />}
              </button>
            ))}
            {list.length === 0 && (
              <p className="px-2 py-2 text-sm text-taupe">No country found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Country-aware university combobox. Nigeria shows the full searchable Nigerian
 * catalogue ("Other / Add University"); any other African country shows its
 * major universities alongside an instant "Type Your University Name" entry so
 * every student across the continent can join seamlessly.
 */
export function UniversityPicker({
  country,
  value,
  onChange,
}: {
  country: Country
  value: string
  onChange: (value: string) => void
}) {
  const isNigeria = country.code === 'NG'
  return (
    <ComboSelect
      value={value}
      onChange={onChange}
      options={universitiesForCountry(country)}
      icon={<GraduationCap size={15} />}
      placeholder={isNigeria ? 'Search Nigerian universities…' : `Search ${country.name} universities…`}
      customLabel={isNigeria ? 'Other / Add University' : 'Type Your University Name'}
    />
  )
}

/** Multi-select preset skill chips plus a free-text custom-skill adder. */
export function SkillPicker({
  value,
  onChange,
}: {
  value: string[]
  onChange: (skills: string[]) => void
}) {
  const [custom, setCustom] = useState('')
  const presetLabels = useMemo(() => SKILLS.map((s) => s.label), [])
  const customSkills = value.filter((s) => !presetLabels.includes(s))

  const toggle = (label: string) =>
    onChange(value.includes(label) ? value.filter((s) => s !== label) : [...value, label])

  const addCustom = () => {
    const s = custom.trim()
    if (s && !value.includes(s)) onChange([...value, s])
    setCustom('')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {SKILLS.map((s) => {
          const active = value.includes(s.label)
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => toggle(s.label)}
              className={cx('chip transition-colors', active && 'chip-active')}
            >
              <span>{s.emoji}</span> {s.label}
            </button>
          )
        })}
      </div>

      {customSkills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {customSkills.map((s) => (
            <span key={s} className="chip chip-active">
              <span>{skillEmoji(s)}</span> {s}
              <button
                type="button"
                onClick={() => toggle(s)}
                className="ml-0.5 rounded-full p-0.5 hover:bg-white/25"
                aria-label={`Remove ${s}`}
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addCustom()
            }
          }}
          placeholder="Add a custom skill (e.g. Debate, Photography club)…"
          className="w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
        />
        <button type="button" onClick={addCustom} className="btn-ghost shrink-0 px-4 text-xs">
          Add
        </button>
      </div>
    </div>
  )
}

/** Read-only skill pills; clickable when `onSelect` is supplied (skill discovery). */
export function SkillBadges({
  skills,
  onSelect,
  max,
}: {
  skills?: string[]
  onSelect?: (skill: string) => void
  /** Show at most this many pills, collapsing the rest into a "+N" chip. */
  max?: number
}) {
  if (!skills || skills.length === 0) return null
  const shown = max ? skills.slice(0, max) : skills
  const extra = max ? skills.length - shown.length : 0
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((s) =>
        onSelect ? (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            className="chip transition-colors hover:border-coral hover:text-coral"
          >
            <span>{skillEmoji(s)}</span> {s}
          </button>
        ) : (
          <span key={s} className="chip">
            <span>{skillEmoji(s)}</span> {s}
          </span>
        ),
      )}
      {extra > 0 && <span className="chip">+{extra}</span>}
    </div>
  )
}

/** One-line campus metadata: flag · university (cap icon) · department. */
export function CampusLine({
  nationality,
  nationalityCode,
  university,
  department,
  className,
}: {
  nationality?: string
  nationalityCode?: string
  university?: string
  department?: string
  className?: string
}) {
  return (
    <span className={cx('flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-taupe', className)}>
      <FlagBadge code={nationalityCode} name={nationality} size="sm" />
      {university && (
        <span className="inline-flex items-center gap-1">
          <GraduationCap size={12} className="shrink-0" />
          <span className="truncate">{university}</span>
        </span>
      )}
      {department && <span className="truncate">· {department}</span>}
    </span>
  )
}

/** The My University / My Country / All Africa 🌍 scope toggle. */
export function CampusScopeToggle({
  value,
  onChange,
}: {
  value: CampusScope
  onChange: (scope: CampusScope) => void
}) {
  const options: { key: CampusScope; label: string; icon?: ReactNode }[] = [
    { key: 'campus', label: 'My University', icon: <GraduationCap size={12} /> },
    { key: 'country', label: 'My Country' },
    { key: 'africa', label: 'All Africa 🌍' },
  ]
  return (
    <div className="inline-flex shrink-0 rounded-full border border-line bg-cream/70 p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={cx(
            'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
            value === o.key ? 'bg-coral text-white shadow-soft' : 'text-taupe hover:text-cocoa',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}
