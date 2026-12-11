// ---------------------------------------------------------------------------
// KOKO — post composer
// Text, photo upload, location tag, category tag, an anonymous "Campus Tea"
// toggle, or an interactive 2–4 option poll. Posts are written to Supabase
// (image to the `posts` bucket) and the live feed refreshes from Postgres.
// ---------------------------------------------------------------------------
import {
  AtSign,
  BarChart3,
  Check,
  ChevronDown,
  Globe2,
  Hash,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Send,
  Smile,
  Sparkles,
  Tag,
  UserPlus,
  Users,
  VenetianMask,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { POST_STYLES, postStyleClass } from '../lib/appConfig'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { fileToDataUrl } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { Author, CategoryTag, LocationTag, PostAudience, TagGroupKey } from '../types'
import { Avatar, Chip } from './ui'

const LOCATIONS: LocationTag[] = ['Main Campus', 'Mini Campus', 'Giri', 'Library', 'Hostel']
const CATEGORIES: CategoryTag[] = ['General', 'Challenge Entry', 'Roommate / Connect', '#SUGC']

/** Post audience options shown in the pill next to the Post button. */
const AUDIENCES: { value: PostAudience; label: string; hint: string; icon: typeof Users }[] = [
  { value: 'public', label: 'Public', hint: 'Anyone on campus', icon: Globe2 },
  { value: 'friends', label: 'Friends Only', hint: 'Your friends', icon: Users },
  { value: 'only_me', label: 'Only Me', hint: 'Just you', icon: Lock },
]

/** Common feelings/activities appended to the post text (Facebook-style). */
const FEELINGS = [
  '😊 happy',
  '😌 grateful',
  '😍 loved',
  '😎 motivated',
  '🥳 excited',
  '😴 tired',
  '😔 a bit down',
  '🔥 fired up',
  '📚 studying',
  '🎉 celebrating',
]

/** The three structured tag buckets a student can attach to a post. */
const TAG_GROUPS: { key: TagGroupKey; label: string; icon: typeof Tag }[] = [
  { key: 'department', label: 'Departments', icon: Hash },
  { key: 'location', label: 'Places / Locations', icon: MapPin },
  { key: 'community', label: 'Communities / Interests', icon: Users },
]

export function Composer() {
  const { user, addPost, requireAuth, tagCatalogue, searchStudents, settings } = useApp()
  const [expanded, setExpanded] = useState(false)
  const [text, setText] = useState('')
  const [backgroundStyle, setBackgroundStyle] = useState('plain')
  const [audience, setAudience] = useState<PostAudience>(settings.privacy.defaultPostAudience)
  const [audienceOpen, setAudienceOpen] = useState(false)
  const [anonymous, setAnonymous] = useState(false)
  const [feelingOpen, setFeelingOpen] = useState(false)
  const [image, setImage] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [location, setLocation] = useState<LocationTag | undefined>()
  const [category, setCategory] = useState<CategoryTag>('General')
  const [pollOpen, setPollOpen] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [tagPickerOpen, setTagPickerOpen] = useState(false)
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [peopleOpen, setPeopleOpen] = useState(false)
  const [peopleQuery, setPeopleQuery] = useState('')
  const [peopleResults, setPeopleResults] = useState<Author[]>([])
  const [peopleBusy, setPeopleBusy] = useState(false)
  const [mentioned, setMentioned] = useState<Author[]>([])
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)

  const allTags = useMemo(
    () => [...tagCatalogue.department, ...tagCatalogue.location, ...tagCatalogue.community],
    [tagCatalogue],
  )
  const selectedTags = useMemo(
    () => allTags.filter((t) => selectedTagIds.includes(t.id)),
    [allTags, selectedTagIds],
  )

  // Debounced student autocomplete for the "Tag People" picker.
  useEffect(() => {
    if (!peopleOpen) return
    let active = true
    setPeopleBusy(true)
    const handle = window.setTimeout(async () => {
      const results = await searchStudents(peopleQuery.trim())
      if (active) {
        setPeopleResults(results)
        setPeopleBusy(false)
      }
    }, 250)
    return () => {
      active = false
      window.clearTimeout(handle)
    }
  }, [peopleOpen, peopleQuery, searchStudents])

  const reset = () => {
    setText('')
    setBackgroundStyle('plain')
    setAudience(settings.privacy.defaultPostAudience)
    setAudienceOpen(false)
    setAnonymous(false)
    setFeelingOpen(false)
    setImage(null)
    setFile(null)
    setLocation(undefined)
    setCategory('General')
    setPollOpen(false)
    setPollQuestion('')
    setPollOptions(['', ''])
    setTagPickerOpen(false)
    setSelectedTagIds([])
    setPeopleOpen(false)
    setPeopleQuery('')
    setPeopleResults([])
    setMentioned([])
    setExpanded(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const toggleTag = (id: string) =>
    setSelectedTagIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]))

  const toggleMention = (student: Author) => {
    if (mentioned.some((m) => m.id === student.id)) {
      setMentioned((prev) => prev.filter((m) => m.id !== student.id))
      return
    }
    setMentioned((prev) => [...prev, student])
    setText((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}@${student.handle} `)
    window.setTimeout(() => textRef.current?.focus(), 0)
  }

  // Append "— feeling …" to the post text, like Facebook's Feeling/Activity.
  const addFeeling = (feeling: string) => {
    setExpanded(true)
    setText((t) => {
      const base = t.replace(/\s*—\s*feeling\s.*$/i, '').trimEnd()
      return `${base}${base ? ' ' : ''}— feeling ${feeling}`
    })
    setFeelingOpen(false)
    window.setTimeout(() => textRef.current?.focus(), 0)
  }

  const activeStyleClass = image ? null : postStyleClass(backgroundStyle)
  const activeAudience = AUDIENCES.find((a) => a.value === audience) ?? AUDIENCES[0]

  const canPost =
    (text.trim().length > 0 || !!image || pollOpen) &&
    (!pollOpen || (pollQuestion.trim() && pollOptions.filter((o) => o.trim()).length >= 2))

  const submit = async () => {
    if (!canPost || busy) return
    if (!requireAuth() || !user) return
    setBusy(true)
    try {
      let imageUrl: string | undefined
      if (file) imageUrl = await uploadToBucket(BUCKETS.posts, user.id, 'feed', file)

      const cleanOptions = pollOptions.map((o) => o.trim()).filter(Boolean)
      await addPost({
        text: text.trim(),
        imageUrl,
        location,
        category,
        backgroundStyle: image ? undefined : backgroundStyle,
        audience,
        isAnonymous: anonymous,
        tags: selectedTags.map((t) => t.label),
        mentions: mentioned.map((m) => m.id),
        poll:
          pollOpen && pollQuestion.trim() && cleanOptions.length >= 2
            ? { question: pollQuestion.trim(), options: cleanOptions }
            : null,
      })
      reset()
    } finally {
      setBusy(false)
    }
  }

  const updateOption = (index: number, value: string) =>
    setPollOptions((prev) => prev.map((o, i) => (i === index ? value : o)))

  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <Avatar author={{ name: user?.name ?? 'Guest' }} size={40} />
        <div className="min-w-0 flex-1">
          <textarea
            ref={textRef}
            value={text}
            onFocus={() => setExpanded(true)}
            onChange={(e) => {
              const value = e.target.value
              // Typing "@" opens the student autocomplete (Tag People).
              if (value.endsWith('@') && !text.endsWith('@')) {
                setExpanded(true)
                setPeopleOpen(true)
              }
              setText(value)
            }}
            rows={expanded ? 3 : 1}
            placeholder="What's on your mind?"
            className="w-full resize-none bg-transparent text-sm text-cocoa placeholder:text-taupe/70 focus:outline-none"
          />

          {/* Background swatch rail (Facebook-style coloured text cards) */}
          {expanded && (
            <div className="mt-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">
                <Sparkles size={12} /> Background
              </p>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {POST_STYLES.map((s) => {
                  const active = backgroundStyle === s.key
                  return (
                    <button
                      key={s.key}
                      onClick={() => setBackgroundStyle(s.key)}
                      title={s.label}
                      aria-label={s.label}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${s.swatch} ${
                        active ? 'ring-2 ring-coral ring-offset-2 ring-offset-white' : ''
                      }`}
                    >
                      {active && (
                        <Check
                          size={14}
                          className={s.key === 'plain' || s.key === 'sparkle' ? 'text-cocoa' : 'text-white'}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Live styled-card preview (text-only posts) */}
          {expanded && activeStyleClass && (
            <div
              className={`mt-3 flex min-h-[140px] items-center justify-center rounded-2xl px-6 py-8 text-center shadow-soft ${activeStyleClass}`}
            >
              <p className="whitespace-pre-wrap font-display text-xl font-extrabold leading-snug">
                {text.trim() || "What's on your mind?"}
              </p>
            </div>
          )}

          {/* Photo preview */}
          {image && (
            <div className="relative mt-2 overflow-hidden rounded-2xl border border-line">
              <img src={image} alt="Attachment preview" className="h-48 w-full object-cover" />
              <button
                onClick={() => {
                  setImage(null)
                  setFile(null)
                  if (fileRef.current) fileRef.current.value = ''
                }}
                className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-cocoa/70 text-white"
                aria-label="Remove photo"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Poll editor */}
          {pollOpen && (
            <div className="mt-3 rounded-2xl border border-line bg-cream/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
                  <BarChart3 size={13} /> Poll
                </span>
                <button onClick={() => setPollOpen(false)} className="text-taupe hover:text-coral" aria-label="Remove poll">
                  <X size={15} />
                </button>
              </div>
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask your question…"
                className="mb-2 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={opt}
                      onChange={(e) => updateOption(i, e.target.value)}
                      placeholder={`Option ${i + 1}`}
                      className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        onClick={() => setPollOptions((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-taupe hover:text-coral"
                        aria-label="Remove option"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-coral"
                >
                  <Plus size={13} /> Add option
                </button>
              )}
            </div>
          )}

          {/* Tag People (@) picker */}
          {peopleOpen && (
            <div className="mt-3 rounded-2xl border border-line bg-cream/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
                  <AtSign size={13} /> Tag People
                </span>
                <button
                  onClick={() => setPeopleOpen(false)}
                  className="text-taupe hover:text-coral"
                  aria-label="Close people picker"
                >
                  <X size={15} />
                </button>
              </div>
              <input
                value={peopleQuery}
                onChange={(e) => setPeopleQuery(e.target.value)}
                placeholder="Search students by name, @handle or department…"
                autoFocus
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
              <div className="no-scrollbar mt-2 max-h-52 space-y-0.5 overflow-y-auto">
                {peopleBusy ? (
                  <p className="flex items-center justify-center gap-2 px-2 py-4 text-xs text-taupe">
                    <Loader2 size={14} className="animate-spin" /> Searching…
                  </p>
                ) : peopleResults.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-taupe">No students found.</p>
                ) : (
                  peopleResults.map((s) => {
                    const active = mentioned.some((m) => m.id === s.id)
                    return (
                      <button
                        key={s.id}
                        onClick={() => toggleMention(s)}
                        className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-white"
                      >
                        <Avatar author={s} size={28} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-cocoa">{s.name}</span>
                          <span className="block truncate text-[11px] text-taupe">@{s.handle}</span>
                        </span>
                        {active ? (
                          <Check size={15} className="shrink-0 text-coral" />
                        ) : (
                          <UserPlus size={15} className="shrink-0 text-taupe" />
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* Structured tag picker (Departments / Places / Communities) */}
          {tagPickerOpen && (
            <div className="mt-3 space-y-3 rounded-2xl border border-line bg-cream/60 p-3">
              {TAG_GROUPS.map(({ key, label, icon: Icon }) => {
                const tags = tagCatalogue[key]
                if (tags.length === 0) return null
                return (
                  <div key={key}>
                    <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">
                      <Icon size={12} /> {label}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <Chip key={t.id} active={selectedTagIds.includes(t.id)} onClick={() => toggleTag(t.id)}>
                          {t.label}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Feeling / Activity picker */}
          {feelingOpen && (
            <div className="mt-3 rounded-2xl border border-line bg-cream/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
                  <Smile size={13} /> Feeling / Activity
                </span>
                <button
                  onClick={() => setFeelingOpen(false)}
                  className="text-taupe hover:text-coral"
                  aria-label="Close feelings"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FEELINGS.map((f) => (
                  <Chip key={f} onClick={() => addFeeling(f)}>
                    {f}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {/* Selected meta */}
          {(location || category !== 'General' || anonymous || mentioned.length > 0 || selectedTags.length > 0 || expanded) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {anonymous && (
                <span className="chip border-coral/30 bg-coral/5 text-coral">
                  <VenetianMask size={12} /> Posting as Anonymous Student
                </span>
              )}
              {location && (
                <span className="chip border-coral/30 bg-coral/5 text-coral">
                  <MapPin size={12} /> {location}
                </span>
              )}
              {category !== 'General' && (
                <span className="chip border-coral/30 bg-coral/5 text-coral">
                  <Tag size={12} /> {category}
                </span>
              )}
              {mentioned.map((m) => (
                <button
                  key={m.id}
                  onClick={() => toggleMention(m)}
                  className="chip border-coral/30 bg-coral/5 text-coral"
                  title="Remove tag"
                >
                  <AtSign size={12} /> {m.handle}
                  <X size={11} />
                </button>
              ))}
              {selectedTags.map((t) => (
                <button
                  key={t.id}
                  onClick={() => toggleTag(t.id)}
                  className="chip"
                  title="Remove tag"
                >
                  {t.label}
                  <X size={11} />
                </button>
              ))}
            </div>
          )}

          {/* Expandable controls */}
          {expanded && (
            <div className="mt-3 space-y-3">
              {/* Location chips */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">Check-in / Place</p>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                  {LOCATIONS.map((loc) => (
                    <Chip
                      key={loc}
                      active={location === loc}
                      onClick={() => setLocation(location === loc ? undefined : loc)}
                    >
                      <MapPin size={12} /> {loc}
                    </Chip>
                  ))}
                </div>
              </div>

              {/* Category chips */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-taupe">Category</p>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                  {CATEGORIES.map((cat) => (
                    <Chip key={cat} active={category === cat} onClick={() => setCategory(cat)}>
                      <Tag size={12} /> {cat}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Action row */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              <button
                onClick={() => fileRef.current?.click()}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
              >
                <ImagePlus size={16} /> Photo
              </button>
              <button
                onClick={() => {
                  setExpanded(true)
                  setFeelingOpen((v) => !v)
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
                title="Add a feeling or activity"
              >
                <Smile size={16} /> Feeling
              </button>
              <button
                onClick={() => setPollOpen((v) => !v)}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
              >
                <BarChart3 size={16} /> Poll
              </button>
              <button
                onClick={() => {
                  setExpanded(true)
                  setTagPickerOpen((v) => !v)
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
                title="Attach department / community tags"
              >
                <Hash size={16} /> Tags
              </button>
              <button
                onClick={() => {
                  setExpanded(true)
                  setPeopleOpen((v) => !v)
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
                title="Tag people in your post"
              >
                <AtSign size={16} /> Tag People
              </button>
              <button
                onClick={() => {
                  setExpanded(true)
                  setAnonymous((v) => !v)
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  anonymous ? 'bg-coral/10 text-coral' : 'text-taupe hover:bg-cream hover:text-coral'
                }`}
                title="Post anonymously as Anonymous Student"
              >
                <VenetianMask size={16} /> Post Anonymously 🎭
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Post audience pill */}
              <div className="relative">
                <button
                  onClick={() => setAudienceOpen((v) => !v)}
                  className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-cocoa hover:border-coral"
                  title="Who can see this post"
                >
                  <activeAudience.icon size={14} className="text-coral" />
                  <span className="hidden sm:inline">{activeAudience.label}</span>
                  <ChevronDown size={13} className="text-taupe" />
                </button>
                {audienceOpen && (
                  <>
                    <button
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setAudienceOpen(false)}
                      aria-label="Close audience menu"
                    />
                    <div className="absolute bottom-full right-0 z-20 mb-2 w-52 overflow-hidden rounded-2xl border border-line bg-white p-1 shadow-card">
                      {AUDIENCES.map((a) => (
                        <button
                          key={a.value}
                          onClick={() => {
                            setAudience(a.value)
                            setAudienceOpen(false)
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-cream"
                        >
                          <a.icon size={15} className="shrink-0 text-coral" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-cocoa">{a.label}</span>
                            <span className="block truncate text-[11px] text-taupe">{a.hint}</span>
                          </span>
                          {audience === a.value && <Check size={14} className="shrink-0 text-coral" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={submit}
                disabled={!canPost || busy}
                className="btn-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Post
              </button>
            </div>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const picked = e.target.files?.[0]
          if (picked?.type.startsWith('image/')) {
            setFile(picked)
            setImage(await fileToDataUrl(picked))
          }
          setExpanded(true)
        }}
      />
    </div>
  )
}
