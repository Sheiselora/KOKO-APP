// ---------------------------------------------------------------------------
// KOKO — Profile tab
// Profile header, contribution stats, the cloud memory archive and a compact
// privacy panel (PIN lock + quick-hide). Signed-out visitors get a warm
// sign-in prompt; there is no dummy/mock account anywhere.
// ---------------------------------------------------------------------------
import {
  Award,
  BookMarked,
  CalendarDays,
  Camera,
  Cloud,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  Smile,
  Sparkles,
  Zap,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  CampusLine,
  ComboSelect,
  CountryPicker,
  SkillBadges,
  SkillPicker,
  UniversityPicker,
} from '../components/identity'
import type { NavKey } from '../components/nav'
import { PostCard } from '../components/PostCard'
import { VerificationCard } from '../components/VerificationCard'
import {
  Avatar,
  BrandLogo,
  EmptyState,
  Modal,
  OfficialAdminBadge,
  SectionHeader,
} from '../components/ui'
import { VerifiedBadge } from '../components/VerifiedBadge'
import {
  COUNTRIES,
  DEFAULT_NATIONALITY,
  DEPARTMENTS,
  type Country,
} from '../data/nigeria'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { relativeTime } from '../lib/time'
import { cx, formatNumber } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type { MemoryItem } from '../types'

type ProfileTab = 'archive' | 'posts' | 'saved'

const ARCHIVE_ICON: Record<MemoryItem['category'], string> = {
  Challenge: '🏅',
  Event: '🎉',
  Upload: '📷',
  Study: '📌',
}

export function ProfilePage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const {
    user,
    posts,
    memories,
    resources,
    memes,
    supabase,
    openAuth,
    isAdmin,
    signOut,
    branding,
    stories,
    openStory,
    updateMyProfile,
    openDiscovery,
  } = useApp()
  const [tab, setTab] = useState<ProfileTab>('archive')
  const [privacyMode, setPrivacyMode] = useState(false)
  const [pinLock, setPinLock] = useState(true)
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null)
  // Nationwide identity editor (bio / quote / nationality / university / skills).
  const [editOpen, setEditOpen] = useState(false)
  const [editBio, setEditBio] = useState('')
  const [editQuote, setEditQuote] = useState('')
  const [editCountry, setEditCountry] = useState<Country>(DEFAULT_NATIONALITY)
  const [editUniversity, setEditUniversity] = useState('')
  const [editDepartment, setEditDepartment] = useState('')
  const [editSkills, setEditSkills] = useState<string[]>([])
  const [savingDetails, setSavingDetails] = useState(false)
  const avatarInput = useRef<HTMLInputElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)

  /** Seed the identity editor from the signed-in student, then open it. */
  const openEditDetails = () => {
    if (!user) return
    setEditBio(user.bio)
    setEditQuote(user.favoriteQuote)
    setEditCountry(
      COUNTRIES.find((c) => c.name.toLowerCase() === (user.nationality || '').toLowerCase()) ?? {
        name: user.nationality || DEFAULT_NATIONALITY.name,
        code: user.nationalityCode || DEFAULT_NATIONALITY.code,
      },
    )
    setEditUniversity(user.university)
    setEditDepartment(user.department)
    setEditSkills(user.skills)
    setEditOpen(true)
  }

  const saveDetails = async () => {
    setSavingDetails(true)
    try {
      await updateMyProfile({
        bio: editBio.trim(),
        favoriteQuote: editQuote.trim(),
        nationality: editCountry.name,
        nationalityCode: editCountry.code,
        university: editUniversity.trim(),
        department: editDepartment.trim(),
        skills: editSkills,
      })
      setEditOpen(false)
    } finally {
      setSavingDetails(false)
    }
  }

  const myPosts = useMemo(
    () => (user ? posts.filter((p) => p.author.id === user.id) : []),
    [posts, user],
  )
  const savedResources = useMemo(() => resources.filter((r) => r.saved), [resources])

  /** Upload a new profile picture or cover photo to Storage, then persist it. */
  const onPickImage = async (kind: 'avatar' | 'cover', file: File | null) => {
    if (!file || !user) return
    setUploading(kind)
    try {
      const bucket = kind === 'cover' ? BUCKETS.covers : BUCKETS.avatars
      const url = await uploadToBucket(bucket, user.id, kind, file)
      await updateMyProfile(kind === 'cover' ? { coverUrl: url } : { avatarUrl: url })
    } finally {
      setUploading(null)
    }
  }

  const hasStory = useMemo(
    () => (user ? stories.some((g) => g.author.id === user.id) : false),
    [stories, user],
  )

  // --- Guest view — nobody is signed in yet --------------------------------
  if (!user) {
    return (
      <div className="space-y-5">
        <EmptyState
          emoji="👋"
          title="You're browsing KOKO as a guest"
          hint={
            supabase.configured
              ? 'Sign in to build your profile, post to the feed and save study materials.'
              : 'Connect Supabase (see .env.example) and sign in to unlock your profile, feeds and Study Vault.'
          }
          action={{ label: 'Sign in to KOKO', onClick: openAuth }}
        />
      </div>
    )
  }

  // --- Admin view — the personal student profile is hidden. KOKO admins are
  //     always shown anonymously as the official "KOKO" account.
  if (isAdmin) {
    return (
      <div className="space-y-5">
        <section className="card overflow-hidden">
          <div className="h-24 bg-gradient-to-br from-coral/25 via-cream to-amber-100" />
          <div className="-mt-11 px-4 pb-4">
            <BrandLogo size={80} className="rounded-full ring-2 ring-white ring-offset-2 ring-offset-cream" />
            <div className="mt-2 flex items-center gap-2">
              <h1 className="font-display text-xl font-extrabold text-cocoa">{branding.appName}</h1>
              <OfficialAdminBadge />
            </div>
            <p className="text-xs text-taupe">Official admin account · @koko</p>
            {branding.adminBio && (
              <p className="mt-2 border-l-2 border-coral/40 pl-2.5 text-sm italic text-cocoa/80">
                “{branding.adminBio}”
              </p>
            )}
            <p className="mt-2 text-sm text-cocoa/90">
              You're signed in as the official KOKO admin. Your real name, @username and personal photo
              stay hidden from students — wherever you post, comment or message, they only ever see the
              KOKO badge. Your official bio is edited in Admin Control Center → Branding &amp; Settings.
            </p>
          </div>
        </section>

        <section className="card p-4">
          <SectionHeader title="What students see" />
          <ul className="space-y-2 text-sm text-cocoa/90">
            {[
              'The coral KOKO logo as your avatar',
              '"KOKO" as your display name with an "Official Admin" badge',
              'Never your @username, email or student profile details',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4">
          <SectionHeader
            title="Admin tools"
            subtitle="Moderate community content from the Admin Control Center."
          />
          <p className="text-sm text-taupe">
            Use the Admin Control Center to run the Daily Challenge, publish events, verify Study Vault
            materials, moderate Groups and Marketplace listings, and lock or unlock the Friday Night Tea
            Room.
          </p>
        </section>

        <button onClick={() => void signOut()} className="btn-ghost w-full justify-center text-coral">
          <LogOut size={15} /> Sign out
        </button>
      </div>
    )
  }

  const myEntries = myPosts.filter((p) => p.isChallengeEntry).length
  const myMemes = memes.filter((m) => m.author.id === user.id).length

  const statCards = [
    { label: 'Posts', value: myPosts.length, icon: MessageSquare },
    { label: 'Entries', value: myEntries, icon: Award },
    { label: 'Memes', value: myMemes, icon: Smile },
    { label: 'Saved', value: savedResources.length, icon: BookMarked },
  ]

  return (
    <div className="space-y-5">
      {/* Facebook-style profile header — cover photo + overlapping avatar */}
      <section className="card overflow-hidden">
        {/* Cover / banner photo */}
        <div className="relative h-40 bg-gradient-to-br from-coral/25 via-cream to-amber-100 sm:h-52">
          {user.coverUrl && (
            <img src={user.coverUrl} alt={`${user.name}'s cover`} className="h-full w-full object-cover" />
          )}
          <button
            onClick={() => coverInput.current?.click()}
            disabled={uploading === 'cover'}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-cocoa/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-cocoa/85 disabled:opacity-60"
          >
            {uploading === 'cover' ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            {uploading === 'cover' ? 'Uploading…' : 'Edit cover'}
          </button>
        </div>

        <div className="px-4 pb-4">
          {/* Circular avatar overlapping the bottom edge of the cover */}
          <div className="relative -mt-14 inline-block">
            <Avatar
              author={user}
              size={92}
              story={hasStory}
              onClick={hasStory ? () => openStory(user.id) : () => avatarInput.current?.click()}
            />
            <button
              onClick={() => avatarInput.current?.click()}
              disabled={uploading === 'avatar'}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-coral text-white transition-colors hover:bg-coral/90 disabled:opacity-60"
              aria-label="Change profile picture"
              title="Change profile picture"
            >
              {uploading === 'avatar' ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
            </button>
          </div>

          <div className="mt-2 flex items-start justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-xl font-extrabold text-cocoa">
                  {user.name}
                </h1>
                <VerifiedBadge stage={user.verificationStage} size="lg" />
              </div>
              <p className="flex items-center gap-1 text-xs text-taupe">
                <span className="truncate">{user.handle}</span>
                {user.level && <span className="shrink-0">· {user.level}</span>}
              </p>
              <CampusLine
                nationality={user.nationality}
                nationalityCode={user.nationalityCode}
                university={user.university}
                department={user.department}
                className="mt-1"
              />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={openEditDetails}
                className="chip border-coral/30 bg-coral/5 text-coral"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                onClick={() => setPrivacyMode((v) => !v)}
                className="chip border-coral/30 bg-coral/5 text-coral"
              >
                {privacyMode ? <EyeOff size={12} /> : <Eye size={12} />}
                {privacyMode ? 'Hidden' : 'Quick hide'}
              </button>
            </div>
          </div>

          {user.skills.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-taupe">
                Skills
              </p>
              <SkillBadges
                skills={user.skills}
                onSelect={(skill) => {
                  openDiscovery({ skill })
                  onNavigate('friends')
                }}
              />
            </div>
          )}

          {user.bio && (
            <p className={cx('mt-2 text-sm text-cocoa/90', privacyMode && 'select-none blur-sm')}>
              {user.bio}
            </p>
          )}
          {user.favoriteQuote && (
            <p
              className={cx(
                'mt-2 border-l-2 border-coral/40 pl-2.5 text-sm italic text-cocoa/80',
                privacyMode && 'select-none blur-sm',
              )}
            >
              “{user.favoriteQuote}”
            </p>
          )}
          <div className="mt-2 flex items-center gap-3 text-[11px] text-taupe">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={11} /> Joined {relativeTime(user.joinedAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles size={11} className="text-coral" /> {formatNumber(user.stampsCount)} stamps
            </span>
          </div>
        </div>
      </section>

      {/* Hidden upload inputs for the profile picture + cover photo */}
      <input
        ref={avatarInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onPickImage('avatar', e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
      <input
        ref={coverInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onPickImage('cover', e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="card flex flex-col items-center gap-1 p-3">
              <Icon size={17} className="text-coral" />
              <span className="font-display text-lg font-extrabold text-cocoa">
                {formatNumber(stat.value)}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-taupe">
                {stat.label}
              </span>
            </div>
          )
        })}
      </div>

      {/* Get Verified / Upgrade Badge */}
      <VerificationCard />

      {/* Segmented control */}
      <div className="flex rounded-full border border-line bg-white p-1">
        {(
          [
            { key: 'archive', label: 'Cloud Archive' },
            { key: 'posts', label: 'My Posts' },
            { key: 'saved', label: 'Saved' },
          ] as { key: ProfileTab; label: string }[]
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={cx(
              'flex-1 rounded-full py-2 text-xs font-bold transition-colors',
              tab === item.key ? 'bg-coral text-white' : 'text-taupe',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Archive */}
      {tab === 'archive' && (
        <section className="space-y-3">
          <SectionHeader
            title="Memory Archive"
            subtitle={`${memories.length} items synced to your cloud`}
            action={
              <span className="chip">
                <Cloud size={12} className="text-coral" /> Synced
              </span>
            }
          />
          {memories.length === 0 ? (
            <EmptyState
              emoji="☁️"
              title="Your archive is empty"
              hint="Enter a daily challenge or bookmark a study material to save it here."
            />
          ) : (
            <div
              className={cx(
                'grid grid-cols-2 gap-3 transition-all duration-300',
                privacyMode && 'pointer-events-none blur-md',
              )}
            >
              {memories.map((memory) => (
                <article key={memory.id} className="card overflow-hidden">
                  {memory.imageUrl ? (
                    <img
                      src={memory.imageUrl}
                      alt={memory.title}
                      loading="lazy"
                      className="h-32 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-32 items-center justify-center bg-gradient-to-br from-coral/15 via-cream to-amber-100">
                      <span className="text-4xl">{memory.emoji}</span>
                    </div>
                  )}
                  <div className="p-3">
                    <p className="line-clamp-2 text-xs font-bold leading-snug text-cocoa">
                      {memory.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-taupe">{relativeTime(memory.createdAt)}</p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[10px] font-semibold text-taupe">
                      {ARCHIVE_ICON[memory.category]} {memory.category}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* My posts */}
      {tab === 'posts' && (
        <section className="space-y-4">
          {myPosts.length === 0 ? (
            <EmptyState
              emoji="📝"
              title="You haven't posted yet"
              hint="Join the daily challenge on the Home tab to get started."
            />
          ) : (
            myPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </section>
      )}

      {/* Saved */}
      {tab === 'saved' && (
        <section className="space-y-3">
          {savedResources.length === 0 ? (
            <EmptyState
              emoji="🔖"
              title="Nothing saved yet"
              hint="Bookmark resources in the Study Vault."
            />
          ) : (
            savedResources.map((resource) => (
              <article key={resource.id} className="card flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral/10 text-coral">
                  <ImageIcon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-cocoa">{resource.title}</p>
                  <p className="text-xs text-taupe">
                    {resource.course} · {resource.type} · {resource.size}
                  </p>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Privacy panel */}
      <section className="card p-4">
        <SectionHeader title="Privacy & Safety" />
        <div className="space-y-2">
          <button
            onClick={() => setPinLock((v) => !v)}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-coral/10 text-coral">
              <Lock size={17} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold text-cocoa">PIN app lock</span>
              <span className="block text-xs text-taupe">
                {pinLock ? 'Enabled — archive protected' : 'Disabled'}
              </span>
            </span>
            <span
              className={cx(
                'relative h-6 w-11 rounded-full transition-colors',
                pinLock ? 'bg-coral' : 'bg-line',
              )}
            >
              <span
                className={cx(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
                  pinLock ? 'left-[22px]' : 'left-0.5',
                )}
              />
            </span>
          </button>

          <button
            onClick={() => setPrivacyMode((v) => !v)}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-coral/10 text-coral">
              <EyeOff size={17} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold text-cocoa">Quick Hide</span>
              <span className="block text-xs text-taupe">Instantly blur your archive on screen</span>
            </span>
            <Zap size={17} className={privacyMode ? 'text-coral' : 'text-taupe'} />
          </button>
        </div>
      </section>

      {/* Account */}
      <button
        onClick={() => void signOut()}
        className="btn-ghost w-full justify-center text-coral"
      >
        <LogOut size={15} /> Sign out
      </button>

      {/* Edit nationwide identity — nationality, university, department & skills */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile details"
        footer={
          <div className="flex gap-2">
            <button onClick={() => setEditOpen(false)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void saveDetails()}
              disabled={savingDetails}
              className="btn-primary flex-1 justify-center disabled:opacity-60"
            >
              {savingDetails ? <Loader2 size={16} className="animate-spin" /> : null}
              {savingDetails ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              Bio
            </label>
            <textarea
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              rows={3}
              maxLength={280}
              placeholder="A short line about you…"
              className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              Favourite quote
            </label>
            <input
              value={editQuote}
              onChange={(e) => setEditQuote(e.target.value)}
              maxLength={160}
              placeholder="Words you live by"
              className="w-full rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              Nationality
            </label>
            <CountryPicker
              value={editCountry}
              onChange={(next) => {
                setEditCountry(next)
                setEditUniversity('')
              }}
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              University
            </label>
            <UniversityPicker
              country={editCountry}
              value={editUniversity}
              onChange={setEditUniversity}
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              Department
            </label>
            <ComboSelect
              value={editDepartment}
              onChange={setEditDepartment}
              options={DEPARTMENTS}
              placeholder="Search departments…"
              customLabel="Add department"
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe">
              Skills
            </label>
            <SkillPicker value={editSkills} onChange={setEditSkills} />
          </div>
        </div>
      </Modal>
    </div>
  )
}
