// ---------------------------------------------------------------------------
// KOKO — Admin Control Center
// The admin-only dashboard:
//   • Branding & Settings — upload a live logo, edit the app name/tagline and
//     lock/unlock the Friday Night Tea Room portal (with a mandatory safety
//     confirmation).
//   • User Management & Analytics — the live total-user counter, a searchable
//     directory of every student with posts/comments/community-guideline
//     strikes, and strike add/remove with a reason.
//   • Daily Challenge + Luck draw.
// Every write here is also enforced by RLS in Supabase.
// ---------------------------------------------------------------------------
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  Check,
  Crown,
  Dices,
  GraduationCap,
  Hash,
  ImagePlus,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Trophy,
  Unlock,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChallengeEditorModal } from '../components/ChallengeEditorModal'
import { CampusLine, SkillBadges } from '../components/identity'
import { Avatar, BrandLogo, Modal, SectionHeader } from '../components/ui'
import { VerifiedBadge } from '../components/VerifiedBadge'
import type { NavKey } from '../components/nav'
import { skillEmoji } from '../data/nigeria'
import { tierForStage } from '../lib/appConfig'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { relativeTime } from '../lib/time'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type {
  DirectoryUser,
  MarketplaceListing,
  StrikeLogEntry,
  TagCatalogue,
  TagGroupKey,
  VerificationMetrics,
} from '../types'

/** Milestone field labels for the 10-stage rule editor. */
type StageReqKey = 'accountDays' | 'posts' | 'comments' | 'likes' | 'friends'
const STAGE_REQ_LABELS: Record<StageReqKey, string> = {
  accountDays: 'Days',
  posts: 'Posts',
  comments: 'Comments',
  likes: 'Likes',
  friends: 'Friends',
}

/** The three structured-tag groups, with their display labels + icons. */
const TAG_GROUPS: { key: TagGroupKey; label: string; hint: string; icon: typeof Hash }[] = [
  { key: 'department', label: 'Departments', hint: 'Faculties & departments students can tag.', icon: Building2 },
  { key: 'location', label: 'Places / Locations', hint: 'Campus spots, hostels, libraries, cafes.', icon: MapPin },
  { key: 'community', label: 'Communities / Interests', hint: 'Clubs, hobbies & interest groups.', icon: Hash },
]

/** Format a numeric Naira price, e.g. 1500 -> "₦1,500". */
function formatPrice(price: number): string {
  return `₦${price.toLocaleString()}`
}

export function AdminControlCenterPage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const {
    user,
    challenge,
    fridayPortalOpen,
    setFridayPortalOpen,
    luckEntries,
    spinLuckWinner,
    deleteLuckEntry,
    branding,
    saveBranding,
    userDirectory,
    totalUsers,
    refreshDirectory,
    loadStrikes,
    addStrike,
    removeStrike,
    focusUserId,
    listings,
    setListingApproval,
    tagCatalogue,
    saveTagCatalogue,
    verificationConfig,
    verificationQueue,
    saveVerificationConfig,
    reviewVerification,
    setUserVerification,
    loadVerificationMetrics,
    refreshVerification,
  } = useApp()

  const [confirm, setConfirm] = useState<null | 'unlock' | 'lock'>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  // --- Marketplace approvals ------------------------------------------------
  const pendingListings = useMemo(
    () => listings.filter((l) => l.approvalStatus === 'pending'),
    [listings],
  )
  const [approvalBusy, setApprovalBusy] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<MarketplaceListing | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const approveListing = async (listing: MarketplaceListing) => {
    setApprovalBusy(listing.id)
    try {
      await setListingApproval(listing.id, 'approved')
    } finally {
      setApprovalBusy(null)
    }
  }

  const submitReject = async () => {
    if (!rejectTarget) return
    setApprovalBusy(rejectTarget.id)
    try {
      await setListingApproval(rejectTarget.id, 'rejected', rejectReason.trim())
      setRejectTarget(null)
      setRejectReason('')
    } finally {
      setApprovalBusy(null)
    }
  }

  // --- Structured tag catalogue ---------------------------------------------
  const [tagDraft, setTagDraft] = useState<TagCatalogue>(tagCatalogue)
  const [tagInputs, setTagInputs] = useState<Record<TagGroupKey, string>>({
    department: '',
    location: '',
    community: '',
  })
  const [savingTags, setSavingTags] = useState(false)

  useEffect(() => setTagDraft(tagCatalogue), [tagCatalogue])

  const addTag = (group: TagGroupKey) => {
    const label = tagInputs[group].trim()
    if (!label) return
    const id = `${group}-${Date.now()}`
    setTagDraft((prev) => ({ ...prev, [group]: [...prev[group], { id, group, label }] }))
    setTagInputs((prev) => ({ ...prev, [group]: '' }))
  }

  const removeTag = (group: TagGroupKey, id: string) => {
    setTagDraft((prev) => ({ ...prev, [group]: prev[group].filter((t) => t.id !== id) }))
  }

  const saveTags = async () => {
    setSavingTags(true)
    try {
      await saveTagCatalogue(tagDraft)
    } finally {
      setSavingTags(false)
    }
  }

  // --- Verification & badges (pricing, rules + the upgrade queue) -----------
  const [vCurrency, setVCurrency] = useState(verificationConfig.currency)
  const [vBluePrice, setVBluePrice] = useState(String(verificationConfig.bluePrice))
  const [vBlackPrice, setVBlackPrice] = useState(String(verificationConfig.blackPrice))
  const [vPaymentNote, setVPaymentNote] = useState(verificationConfig.paymentNote)
  const [vStages, setVStages] = useState(verificationConfig.stages)
  const [vSaving, setVSaving] = useState(false)
  const [vBusy, setVBusy] = useState<string | null>(null)
  const [vNotes, setVNotes] = useState<Record<string, string>>({})
  const [vCustom, setVCustom] = useState<Record<string, number>>({})
  const [liveMetrics, setLiveMetrics] = useState<Record<string, VerificationMetrics>>({})
  const [badgeFor, setBadgeFor] = useState<{ userId: string; name: string } | null>(null)
  const [badgeStage, setBadgeStage] = useState(0)
  const [badgeNote, setBadgeNote] = useState('')

  useEffect(() => {
    setVCurrency(verificationConfig.currency)
    setVBluePrice(String(verificationConfig.bluePrice))
    setVBlackPrice(String(verificationConfig.blackPrice))
    setVPaymentNote(verificationConfig.paymentNote)
    setVStages(verificationConfig.stages)
  }, [verificationConfig])

  const pendingVerifications = useMemo(
    () => verificationQueue.filter((r) => r.status === 'pending'),
    [verificationQueue],
  )

  // Pull each pending student's live metrics so the admin sees fresh numbers.
  useEffect(() => {
    const ids = [...new Set(pendingVerifications.map((r) => r.userId))]
    if (ids.length === 0) return
    let cancelled = false
    void Promise.all(
      ids.map(async (id) => [id, await loadVerificationMetrics(id)] as const),
    ).then((pairs) => {
      if (cancelled) return
      setLiveMetrics((prev) => {
        const next = { ...prev }
        pairs.forEach(([id, m]) => {
          next[id] = m
        })
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [pendingVerifications, loadVerificationMetrics])

  const updateStageReq = (stage: number, key: StageReqKey, value: string) => {
    const num = Math.max(0, Math.floor(Number(value) || 0))
    setVStages((prev) =>
      prev.map((s) => (s.stage === stage ? { ...s, requirements: { ...s.requirements, [key]: num } } : s)),
    )
  }

  const saveVConfig = async () => {
    setVSaving(true)
    try {
      await saveVerificationConfig({
        currency: vCurrency.trim() || 'NGN',
        bluePrice: Math.max(0, Number(vBluePrice) || 0),
        blackPrice: Math.max(0, Number(vBlackPrice) || 0),
        paymentNote: vPaymentNote.trim(),
        stages: vStages,
      })
    } finally {
      setVSaving(false)
    }
  }

  const approveRequest = async (requestId: string, stage: number) => {
    setVBusy(requestId)
    try {
      await reviewVerification(requestId, 'approved', stage, (vNotes[requestId] ?? '').trim())
    } finally {
      setVBusy(null)
    }
  }

  const rejectRequest = async (requestId: string) => {
    setVBusy(requestId)
    try {
      await reviewVerification(requestId, 'rejected', 0, (vNotes[requestId] ?? '').trim())
    } finally {
      setVBusy(null)
    }
  }

  const openBadgeEditor = (user: DirectoryUser) => {
    setBadgeFor({ userId: user.id, name: user.author.name })
    setBadgeStage(user.verificationStage)
    setBadgeNote('')
  }

  const saveBadge = async () => {
    if (!badgeFor) return
    setVBusy(badgeFor.userId)
    try {
      await setUserVerification(badgeFor.userId, badgeStage, badgeNote.trim())
      setBadgeFor(null)
      setBadgeNote('')
    } finally {
      setVBusy(null)
    }
  }

  // --- Branding & Settings -------------------------------------------------
  const [appName, setAppName] = useState(branding.appName)
  const [tagline, setTagline] = useState(branding.tagline)
  const [adminBio, setAdminBio] = useState(branding.adminBio)
  const [savingBrand, setSavingBrand] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setAppName(branding.appName)
    setTagline(branding.tagline)
    setAdminBio(branding.adminBio)
  }, [branding.appName, branding.tagline, branding.adminBio])

  const saveText = async () => {
    setSavingBrand(true)
    try {
      await saveBranding({
        appName: appName.trim() || 'KOKO',
        tagline: tagline.trim(),
        adminBio: adminBio.trim(),
      })
    } finally {
      setSavingBrand(false)
    }
  }

  const uploadLogo = async (file: File | null) => {
    if (!file || !user) return
    setLogoBusy(true)
    try {
      const url = await uploadToBucket(BUCKETS.branding, user.id, 'logo', file)
      await saveBranding({ logoUrl: url })
    } finally {
      setLogoBusy(false)
    }
  }

  // --- Directory, analytics & strikes --------------------------------------
  const [query, setQuery] = useState('')
  const [strikeFor, setStrikeFor] = useState<DirectoryUser | null>(null)
  const [reason, setReason] = useState('')
  const [strikeBusy, setStrikeBusy] = useState(false)
  const [logFor, setLogFor] = useState<DirectoryUser | null>(null)
  const [log, setLog] = useState<StrikeLogEntry[]>([])
  const [logBusy, setLogBusy] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return userDirectory
    return userDirectory.filter((u) =>
      `${u.author.name} ${u.author.handle} ${u.email} ${u.department} ${u.level} ${u.university ?? ''}`
        .toLowerCase()
        .includes(q),
    )
  }, [userDirectory, query])

  // Nationwide breakdown: registered students grouped by university + top skills.
  const breakdown = useMemo(() => {
    const unis = new Map<string, number>()
    const skills = new Map<string, number>()
    userDirectory.forEach((u) => {
      const uni = u.university?.trim() || 'Other / Unspecified'
      unis.set(uni, (unis.get(uni) ?? 0) + 1)
      ;(u.skills ?? []).forEach((s) => skills.set(s, (skills.get(s) ?? 0) + 1))
    })
    const ranked = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])
    const universities = ranked(unis)
    return {
      universities: universities.slice(0, 8),
      universityTotal: universities.length,
      topCount: universities[0]?.[1] ?? 0,
      skills: ranked(skills).slice(0, 12),
    }
  }, [userDirectory])

  // Deep link from a "New student joined" alert → scroll to that account.
  useEffect(() => {
    if (!focusUserId) return
    const el = document.getElementById(`admin-user-${focusUserId}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focusUserId, filtered])

  const submitStrike = async () => {
    if (!strikeFor || !reason.trim()) return
    setStrikeBusy(true)
    try {
      await addStrike(strikeFor.id, reason.trim())
      setStrikeFor(null)
      setReason('')
    } finally {
      setStrikeBusy(false)
    }
  }

  const openLog = async (u: DirectoryUser) => {
    setLogFor(u)
    setLogBusy(true)
    try {
      setLog(await loadStrikes(u.id))
    } finally {
      setLogBusy(false)
    }
  }

  const removeLogStrike = async (id: string) => {
    await removeStrike(id)
    if (logFor) setLog(await loadStrikes(logFor.id))
  }

  const confirmPortal = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      await setFridayPortalOpen(confirm === 'unlock')
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  const spinRandom = async () => {
    const pool = luckEntries.filter((e) => !e.isWinner)
    const list = pool.length > 0 ? pool : luckEntries
    if (list.length === 0) return
    const pick = list[Math.floor(Math.random() * list.length)]
    await spinLuckWinner(pick.id)
  }

  return (
    <div className="space-y-5">
      <SectionHeader title="Admin Control Center" subtitle="Admin-only controls for KOKO." />

      {/* Branding & Settings */}
      <section className="card p-4">
        <SectionHeader
          title="Branding & Settings"
          subtitle="Update the live app identity without touching code."
        />

        {/* Live logo preview + upload */}
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream/60 p-3">
          <div className="relative shrink-0">
            <BrandLogo size={56} className="rounded-2xl" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-cocoa">App logo</p>
            <p className="text-xs text-taupe">
              Shown on the splash, top bar, login screen and the KOKO admin avatar.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5">
            <button
              onClick={() => logoInput.current?.click()}
              disabled={logoBusy}
              className="btn-ghost py-1.5 text-xs disabled:opacity-60"
            >
              {logoBusy ? <Sparkles size={13} className="animate-pulse" /> : <ImagePlus size={13} />}
              {logoBusy ? 'Uploading…' : 'Upload'}
            </button>
            {branding.logoUrl !== '/koko-logo.jpg' && (
              <button
                onClick={() => void saveBranding({ logoUrl: '/koko-logo.jpg' })}
                className="btn-ghost py-1.5 text-xs text-taupe"
              >
                <RotateCcw size={13} /> Use default logo
              </button>
            )}
          </div>
        </div>
        <input
          ref={logoInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void uploadLogo(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />

        {/* App name + tagline */}
        <div className="mt-3 space-y-3">
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe" htmlFor="brand-name">
              App name
            </label>
            <input
              id="brand-name"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="KOKO"
              className="w-full rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe" htmlFor="brand-tagline">
              Welcome tagline
            </label>
            <input
              id="brand-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="The student community for your campus."
              className="w-full rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe" htmlFor="brand-admin-bio">
              Official KOKO Admin bio
            </label>
            <textarea
              id="brand-admin-bio"
              value={adminBio}
              onChange={(e) => setAdminBio(e.target.value)}
              rows={3}
              maxLength={280}
              placeholder="Shown on the anonymous KOKO Admin card & support header."
              className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
            />
            <p className="mt-1 px-1 text-[11px] text-taupe">
              Students see this on the KOKO Admin support card and when they open a chat with Admin —
              never your name, email or student profile.
            </p>
          </div>
          <button
            onClick={saveText}
            disabled={savingBrand}
            className="btn-primary w-full justify-center disabled:opacity-60"
          >
            {savingBrand ? 'Saving…' : 'Save branding'}
          </button>
        </div>
      </section>

      {/* Friday Night Tea Room portal */}
      <section className="card p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cocoa text-white">
            <ShieldCheck size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-cocoa">Friday Night Tea Room portal</p>
            <p className="text-xs text-taupe">Control whether students can enter the room.</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              fridayPortalOpen ? 'bg-coral/10 text-coral' : 'bg-cream text-taupe'
            }`}
          >
            {fridayPortalOpen ? 'Unlocked' : 'Locked'}
          </span>
        </div>

        <button
          onClick={() => setConfirm(fridayPortalOpen ? 'lock' : 'unlock')}
          className={`mt-4 w-full justify-center py-2.5 ${fridayPortalOpen ? 'btn-ghost' : 'btn-primary'}`}
        >
          {fridayPortalOpen ? <Lock size={16} /> : <Unlock size={16} />}
          {fridayPortalOpen ? 'Lock the portal' : 'Unlock the portal'}
        </button>
      </section>

      {/* Marketplace Approvals */}
      <section className="card p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cocoa text-white">
              <Store size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-cocoa">Marketplace Approvals</p>
              <p className="text-xs text-taupe">New listings stay hidden until you approve them.</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-coral/10 px-3 py-1 text-xs font-bold text-coral">
            {pendingListings.length} pending
          </span>
        </div>

        {pendingListings.length === 0 ? (
          <p className="mt-3 text-sm text-taupe">Nothing waiting for review. 🎉</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pendingListings.map((l) => (
              <li key={l.id} className="rounded-2xl border border-line bg-white p-3">
                <div className="flex gap-3">
                  {l.images[0] ? (
                    <img
                      src={l.images[0]}
                      alt={l.title}
                      className="h-20 w-20 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-coral/20 via-cream to-amber-100 text-coral">
                      <Store size={24} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-cocoa">{l.title}</p>
                    <p className="truncate text-xs text-taupe">
                      {l.shopName || l.seller.name} · {l.seller.handle}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-coral">
                      {l.price !== null ? formatPrice(l.price) : l.priceNote || 'Price on request'}
                    </p>
                    {l.description && (
                      <p className="mt-1 line-clamp-3 text-xs text-taupe">{l.description}</p>
                    )}
                    {l.images.length > 1 && (
                      <p className="mt-1 text-[11px] text-taupe">+{l.images.length - 1} more photo(s)</p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => void approveListing(l)}
                    disabled={approvalBusy === l.id}
                    className="btn-primary flex-1 justify-center py-2 text-xs disabled:opacity-40"
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    onClick={() => {
                      setRejectTarget(l)
                      setRejectReason('')
                    }}
                    disabled={approvalBusy === l.id}
                    className="btn-ghost flex-1 justify-center py-2 text-xs text-coral disabled:opacity-40"
                  >
                    <X size={14} /> Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Verification & Badges */}
      <section className="card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cocoa text-white">
              <BadgeCheck size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-cocoa">Verification &amp; Badges</p>
              <p className="text-xs text-taupe">Blue / Black pricing, rules &amp; the upgrade queue.</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-coral/10 px-2.5 py-1 text-xs font-bold text-coral">
            {pendingVerifications.length} pending
          </span>
        </div>

        {/* Pricing */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <label className="text-[11px] font-bold uppercase tracking-wide text-taupe">
            Currency
            <input
              value={vCurrency}
              onChange={(e) => setVCurrency(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-cocoa focus:border-coral focus:outline-none"
            />
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wide text-taupe">
            Blue Tier price
            <input
              value={vBluePrice}
              inputMode="numeric"
              onChange={(e) => setVBluePrice(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-cocoa focus:border-coral focus:outline-none"
            />
          </label>
          <label className="text-[11px] font-bold uppercase tracking-wide text-taupe">
            Black Tier price
            <input
              value={vBlackPrice}
              inputMode="numeric"
              onChange={(e) => setVBlackPrice(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-line bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-cocoa focus:border-coral focus:outline-none"
            />
          </label>
        </div>
        <label className="mt-2 block text-[11px] font-bold uppercase tracking-wide text-taupe">
          Payment note
          <textarea
            value={vPaymentNote}
            onChange={(e) => setVPaymentNote(e.target.value)}
            rows={2}
            className="mt-1 w-full resize-none rounded-2xl border border-line bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-cocoa focus:border-coral focus:outline-none"
          />
        </label>

        {/* Per-stage rules & boosts */}
        <details className="mt-3 rounded-2xl border border-line bg-white p-3">
          <summary className="cursor-pointer text-xs font-bold text-cocoa">
            Stage rules &amp; boosts (Stages 1–10)
          </summary>
          <div className="mt-2 space-y-2">
            {vStages.map((s) => (
              <div key={s.stage} className="rounded-xl border border-line p-2">
                <div className="flex items-center gap-2">
                  <VerifiedBadge stage={s.stage} size="sm" showStage={false} />
                  <span className="text-xs font-bold text-cocoa">
                    Stage {s.stage} · {s.label}
                  </span>
                  <span className="ml-auto rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold text-taupe">
                    Boost ×{s.boost.toFixed(1)}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                  {(Object.keys(STAGE_REQ_LABELS) as StageReqKey[]).map((k) => (
                    <label key={k} className="text-[10px] font-semibold text-taupe">
                      {STAGE_REQ_LABELS[k]}
                      <input
                        type="number"
                        min={0}
                        value={s.requirements[k]}
                        onChange={(e) => updateStageReq(s.stage, k, e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-line bg-white px-2 py-1 text-xs font-normal text-cocoa focus:border-coral focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>

        <button
          onClick={() => void saveVConfig()}
          disabled={vSaving}
          className="btn-primary mt-3 w-full justify-center disabled:opacity-60"
        >
          {vSaving ? 'Saving…' : 'Save pricing & rules'}
        </button>

        {/* Upgrade queue */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wide text-taupe">Upgrade queue</p>
          <button onClick={() => void refreshVerification()} className="btn-ghost py-1.5 text-[11px]">
            <RotateCcw size={12} /> Refresh
          </button>
        </div>

        {pendingVerifications.length === 0 ? (
          <p className="mt-2 text-sm text-taupe">No pending verification requests.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {pendingVerifications.map((r) => {
              const m = liveMetrics[r.userId] ?? r.metricsSnapshot
              const custom = vCustom[r.id] ?? r.requestedStage
              return (
                <li key={r.id} className="rounded-2xl border border-line bg-white p-3">
                  <div className="flex items-center gap-3">
                    <Avatar author={r.author ?? { name: 'Student' }} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-cocoa">{r.author?.name ?? 'Student'}</p>
                      <p className="truncate text-xs text-taupe">{r.author?.handle ?? 'badge upgrade request'}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1">
                      <VerifiedBadge stage={r.requestedStage} size="md" showStage={false} />
                      <span className="text-[11px] font-bold text-cocoa">Stage {r.requestedStage}</span>
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Metric label="Posts" value={m.posts ?? 0} />
                    <Metric label="Comments" value={m.comments ?? 0} />
                    <Metric label="Likes" value={m.likes ?? 0} />
                    <Metric label="Friends" value={m.friends ?? 0} />
                    <span
                      className={cx(
                        'rounded-full px-2.5 py-1 text-[11px] font-bold',
                        (m.strikes ?? 0) > 0 ? 'bg-coral/10 text-coral' : 'bg-cream text-taupe',
                      )}
                    >
                      Strikes · {m.strikes ?? 0}
                    </span>
                    <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-taupe">
                      {r.tierType === 'black' ? 'Black' : 'Blue'} Tier ·{' '}
                      {r.qualificationPath === 'paid' ? 'Paid' : 'Earned'}
                    </span>
                  </div>

                  {r.qualificationPath === 'paid' && (
                    <div className="mt-2 rounded-xl bg-cream px-3 py-2 text-[11px] text-cocoa/80">
                      <p>
                        Reference: <span className="font-bold">{r.paymentReference || '—'}</span> · Amount:{' '}
                        <span className="font-bold">
                          {r.paymentAmount != null
                            ? `${vCurrency} ${r.paymentAmount.toLocaleString()}`
                            : '—'}
                        </span>
                      </p>
                      {r.paymentProofUrl ? (
                        <a
                          href={r.paymentProofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block font-bold text-coral underline"
                        >
                          View payment receipt
                        </a>
                      ) : (
                        <p className="mt-1 text-taupe">No receipt attached.</p>
                      )}
                    </div>
                  )}

                  <input
                    value={vNotes[r.id] ?? ''}
                    onChange={(e) => setVNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    placeholder="Admin note (sent to the student)…"
                    className="mt-2 w-full rounded-xl border border-line bg-white px-3 py-2 text-xs text-cocoa focus:border-coral focus:outline-none"
                  />

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => void approveRequest(r.id, r.requestedStage)}
                      disabled={vBusy === r.id}
                      className="btn-primary py-2 text-xs disabled:opacity-40"
                    >
                      <Check size={13} /> Approve Stage {r.requestedStage}
                    </button>
                    <div className="flex items-center gap-1 rounded-full border border-line bg-white pl-2 pr-1">
                      <label className="text-[10px] font-bold uppercase text-taupe" htmlFor={`assign-${r.id}`}>
                        Assign
                      </label>
                      <input
                        id={`assign-${r.id}`}
                        type="number"
                        min={1}
                        max={10}
                        value={custom}
                        onChange={(e) =>
                          setVCustom((prev) => ({
                            ...prev,
                            [r.id]: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                          }))
                        }
                        className="w-12 bg-transparent py-1 text-xs font-bold text-cocoa focus:outline-none"
                      />
                      <button
                        onClick={() => void approveRequest(r.id, custom)}
                        disabled={vBusy === r.id}
                        className="rounded-full bg-cocoa px-2.5 py-1 text-[11px] font-bold text-white hover:bg-cocoa/90 disabled:opacity-40"
                      >
                        Set
                      </button>
                    </div>
                    <button
                      onClick={() => void rejectRequest(r.id)}
                      disabled={vBusy === r.id}
                      className="ml-auto inline-flex items-center gap-1 rounded-full bg-coral/10 px-3 py-2 text-xs font-bold text-coral hover:bg-coral/20 disabled:opacity-40"
                    >
                      <X size={13} /> Reject
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Structured tags */}
      <section className="card p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-bold text-cocoa">Structured Tags</p>
            <p className="text-xs text-taupe">Manage the Departments, Places and Communities students can tag.</p>
          </div>
          <button
            onClick={() => void saveTags()}
            disabled={savingTags}
            className="btn-primary shrink-0 py-2 text-xs disabled:opacity-60"
          >
            {savingTags ? 'Saving…' : 'Save'}
          </button>
        </div>

        <div className="mt-3 space-y-4">
          {TAG_GROUPS.map(({ key, label, hint, icon: Icon }) => (
            <div key={key}>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
                <Icon size={13} /> {label}
              </p>
              <p className="mb-1.5 text-[11px] text-taupe/80">{hint}</p>
              <div className="flex flex-wrap gap-1.5">
                {tagDraft[key].map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-cocoa"
                  >
                    {t.label}
                    <button
                      onClick={() => removeTag(key, t.id)}
                      className="text-taupe hover:text-coral"
                      aria-label={`Remove ${t.label}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                {tagDraft[key].length === 0 && (
                  <span className="text-[11px] italic text-taupe/70">No {label.toLowerCase()} yet.</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  value={tagInputs[key]}
                  onChange={(e) => setTagInputs((prev) => ({ ...prev, [key]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addTag(key)
                    }
                  }}
                  placeholder={`Add a ${label.toLowerCase().replace(/s$/, '')}…`}
                  className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
                />
                <button
                  onClick={() => addTag(key)}
                  disabled={!tagInputs[key].trim()}
                  className="btn-ghost shrink-0 py-2 text-xs disabled:opacity-40"
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* User Management & Analytics */}
      <section className="card p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-bold text-cocoa">User Management &amp; Analytics</p>
            <p className="text-xs text-taupe">
              New sign-ups alert you automatically in the Alerts tab.
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-2xl font-extrabold text-coral">{totalUsers}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-taupe">Total users</p>
          </div>
        </div>

        {/* Search + refresh */}
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search students by name, handle, department…"
              className="w-full rounded-2xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm focus:border-coral focus:outline-none"
            />
          </div>
          <button
            onClick={() => void refreshDirectory()}
            className="btn-ghost shrink-0 py-2.5 text-xs"
            title="Refresh directory"
          >
            <RotateCcw size={14} /> Refresh
          </button>
        </div>

        {/* Nationwide breakdown — students by university & top skills */}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
              <GraduationCap size={13} /> Students by university
              {breakdown.universityTotal > 0 && (
                <span className="ml-auto font-semibold normal-case text-taupe/80">
                  {breakdown.universityTotal} represented
                </span>
              )}
            </p>
            {breakdown.universities.length === 0 ? (
              <p className="text-sm text-taupe">No university data yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {breakdown.universities.map(([name, count]) => (
                  <li key={name} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-cocoa">{name}</span>
                    <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-cream">
                      <span
                        className="block h-full rounded-full bg-coral"
                        style={{ width: `${breakdown.topCount ? Math.round((count / breakdown.topCount) * 100) : 0}%` }}
                      />
                    </span>
                    <span className="w-6 shrink-0 text-right text-xs font-bold text-cocoa">{count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-2xl border border-line bg-white p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-taupe">
              <Sparkles size={13} /> Top skills
            </p>
            {breakdown.skills.length === 0 ? (
              <p className="text-sm text-taupe">No skills captured yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {breakdown.skills.map(([label, count]) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-cocoa"
                  >
                    <span>{skillEmoji(label)}</span> {label}
                    <span className="font-bold text-coral">· {count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Directory list */}
        {filtered.length === 0 ? (
          <p className="mt-4 text-sm text-taupe">
            {userDirectory.length === 0 ? 'No student accounts yet.' : `No accounts match “${query}”.`}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {filtered.map((u) => (
              <li
                key={u.id}
                id={`admin-user-${u.id}`}
                className={cx(
                  'rounded-2xl border p-3',
                  focusUserId === u.id ? 'border-coral/50 bg-coral/5' : 'border-line bg-white',
                )}
              >
                <div className="flex items-center gap-3">
                  <Avatar author={u.author} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-cocoa">{u.author.name}</p>
                    <p className="truncate text-xs text-taupe">
                      {u.author.handle}
                      {u.level ? ` · ${u.level}` : ''}
                    </p>
                    <CampusLine
                      nationality={u.nationality}
                      nationalityCode={u.nationalityCode}
                      university={u.university}
                      department={u.department}
                      className="mt-0.5"
                    />
                    <p className="truncate text-[11px] text-taupe/80">
                      {u.email} · joined {relativeTime(u.joinedAt)}
                    </p>
                  </div>
                </div>

                {u.skills && u.skills.length > 0 && (
                  <div className="mt-2">
                    <SkillBadges skills={u.skills} max={6} />
                  </div>
                )}

                {/* Activity metrics */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Metric label="Posts" value={u.postsCount} />
                  <Metric label="Comments" value={u.commentsCount} />
                  <button
                    onClick={() => openBadgeEditor(u)}
                    className={cx(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors',
                      u.verificationStage > 0
                        ? 'bg-[#111111] text-[#F2C14E] hover:opacity-90'
                        : 'bg-cream text-taupe hover:bg-line/60',
                    )}
                    title="Assign, upgrade or revoke this student's badge"
                  >
                    <BadgeCheck size={12} /> Badge · S{u.verificationStage}
                  </button>
                  <button
                    onClick={() => void openLog(u)}
                    className={cx(
                      'rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors',
                      u.strikesCount > 0
                        ? 'bg-coral/10 text-coral hover:bg-coral/20'
                        : 'bg-cream text-taupe hover:bg-line/60',
                    )}
                    title="View strikes log"
                  >
                    Strikes · {u.strikesCount}
                  </button>
                  <button
                    onClick={() => {
                      setStrikeFor(u)
                      setReason('')
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-full bg-cocoa px-2.5 py-1 text-[11px] font-bold text-white hover:bg-cocoa/90"
                  >
                    <Plus size={12} /> Add strike
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Daily Challenge */}
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-cocoa">Daily Challenge</p>
          <button onClick={() => setEditorOpen(true)} className="btn-ghost py-2 text-xs">
            <Plus size={13} /> {challenge ? 'Edit' : 'New'}
          </button>
        </div>
        {challenge ? (
          <div className="mt-2">
            <p className="font-display font-bold text-cocoa">{challenge.title}</p>
            <p className="text-xs text-taupe">{challenge.theme}</p>
            <p className="mt-1 text-xs text-taupe">{challenge.entries} entries today</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-taupe">No challenge is live. Create one to open the day.</p>
        )}
      </section>

      {/* Luck draw */}
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-sm font-bold text-cocoa">
            <Dices /> Luck draw · {luckEntries.length}
          </p>
          {luckEntries.length > 0 && (
            <button onClick={spinRandom} className="btn-primary py-2 text-xs">
              <Sparkles size={14} /> Spin winner
            </button>
          )}
        </div>

        {luckEntries.length === 0 ? (
          <p className="mt-2 text-sm text-taupe">No entries yet.</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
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
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick links */}
      <section className="card flex items-center gap-2 p-3 text-xs">
        <button onClick={() => onNavigate('challenge')} className="btn-ghost flex-1 justify-center py-2 text-xs">
          Daily Challenge &amp; Luck
        </button>
        <button onClick={() => onNavigate('vault')} className="btn-ghost flex-1 justify-center py-2 text-xs">
          Study Vault
        </button>
      </section>

      <ChallengeEditorModal open={editorOpen} onClose={() => setEditorOpen(false)} />

      {/* Add-strike modal (with a reason) */}
      <Modal
        open={strikeFor !== null}
        onClose={() => setStrikeFor(null)}
        title={strikeFor ? `Add strike · ${strikeFor.author.name}` : 'Add strike'}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setStrikeFor(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={submitStrike}
              disabled={strikeBusy || !reason.trim()}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              {strikeBusy ? 'Working…' : 'Add strike'}
            </button>
          </div>
        }
      >
        <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe" htmlFor="strike-reason">
          Reason
        </label>
        <textarea
          id="strike-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="e.g. Posted spam links in the feed"
          className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
        />
        <p className="mt-2 text-xs text-taupe">
          This records a community-guideline strike and increments the student’s strike count.
        </p>
      </Modal>

      {/* Strikes log modal */}
      <Modal
        open={logFor !== null}
        onClose={() => setLogFor(null)}
        title={logFor ? `Strikes · ${logFor.author.name}` : 'Strikes'}
      >
        {logBusy ? (
          <p className="py-6 text-center text-sm text-taupe">Loading…</p>
        ) : log.length === 0 ? (
          <p className="py-6 text-center text-sm text-taupe">No strikes on this account. 🎉</p>
        ) : (
          <ul className="space-y-2">
            {log.map((s) => (
              <li key={s.id} className="flex items-start gap-3 rounded-2xl border border-line p-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-coral/10 text-coral">
                  <AlertTriangle size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-cocoa">{s.reason || 'Community-guideline strike'}</p>
                  <p className="text-[11px] text-taupe">{relativeTime(s.createdAt)}</p>
                </div>
                <button
                  onClick={() => void removeLogStrike(s.id)}
                  className="rounded-full p-1.5 text-taupe hover:bg-cream hover:text-coral"
                  aria-label="Remove strike"
                  title="Remove strike"
                >
                  <Minus size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {/* Mandatory safety confirmation for the Friday portal */}
      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'unlock' ? 'Unlock Friday Night Portal' : 'Lock Friday Night Portal'}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setConfirm(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button onClick={confirmPortal} disabled={busy} className="btn-primary flex-1 justify-center disabled:opacity-40">
              {busy ? 'Working…' : 'Yes, confirm'}
            </button>
          </div>
        }
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral/10 text-coral">
            <AlertTriangle size={20} />
          </span>
          <p className="text-sm leading-relaxed text-cocoa">
            {confirm === 'unlock'
              ? "Are you sure you want to unlock the Friday Night Portal now? Please confirm this wasn't clicked by mistake."
              : "Are you sure you want to lock the Friday Night Portal now? Please confirm this wasn't clicked by mistake."}
          </p>
        </div>
      </Modal>

      {/* Reject-listing modal (optional reason) */}
      <Modal
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget ? `Reject · ${rejectTarget.title}` : 'Reject listing'}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setRejectTarget(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void submitReject()}
              disabled={approvalBusy === rejectTarget?.id}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              {approvalBusy === rejectTarget?.id ? 'Working…' : 'Reject listing'}
            </button>
          </div>
        }
      >
        <label className="mb-1 block px-1 text-xs font-bold uppercase tracking-wide text-taupe" htmlFor="reject-reason">
          Reason (optional)
        </label>
        <textarea
          id="reject-reason"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
          placeholder="e.g. Duplicate listing / missing clear photo"
          className="w-full resize-none rounded-2xl border border-line bg-white p-3 text-sm text-cocoa focus:border-coral focus:outline-none"
        />
        <p className="mt-2 text-xs text-taupe">The vendor is notified and can see this reason.</p>
      </Modal>

      {/* Badge assign / downgrade / revoke modal */}
      <Modal
        open={badgeFor !== null}
        onClose={() => setBadgeFor(null)}
        title={badgeFor ? `Badge · ${badgeFor.name}` : 'Badge'}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setBadgeFor(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void saveBadge()}
              disabled={vBusy === badgeFor?.userId}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              {vBusy === badgeFor?.userId ? 'Saving…' : badgeStage === 0 ? 'Revoke badge' : `Set Stage ${badgeStage}`}
            </button>
          </div>
        }
      >
        <div className="flex items-center gap-2">
          <VerifiedBadge stage={badgeStage} size="lg" />
          <p className="text-sm font-bold text-cocoa">
            {badgeStage === 0
              ? 'No badge'
              : `Stage ${badgeStage} · ${tierForStage(badgeStage) === 'black' ? 'Black' : 'Blue'} Tier`}
          </p>
        </div>
        <p className="mt-2 text-xs text-taupe">
          Assign any stage 1–10, downgrade, or set 0 to revoke. The student is notified automatically.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
            <button
              key={s}
              onClick={() => setBadgeStage(s)}
              className={cx(
                'flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-colors',
                badgeStage === s
                  ? 'bg-coral text-white'
                  : s >= 6
                    ? 'bg-[#111111] text-[#F2C14E]'
                    : s >= 1
                      ? 'bg-[#1D9BF0]/10 text-[#1281C4]'
                      : 'bg-cream text-taupe',
              )}
            >
              {s === 0 ? <Crown size={14} className="opacity-40" /> : s}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-taupe">
          Note to student (optional)
          <textarea
            value={badgeNote}
            onChange={(e) => setBadgeNote(e.target.value)}
            rows={2}
            placeholder="e.g. Welcome to Black Tier — payment confirmed."
            className="mt-1 w-full resize-none rounded-2xl border border-line bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-cocoa focus:border-coral focus:outline-none"
          />
        </label>
      </Modal>
    </div>
  )
}

/** A single activity metric pill in the admin directory. */
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-taupe">
      {label} · <span className="text-cocoa">{value}</span>
    </span>
  )
}
