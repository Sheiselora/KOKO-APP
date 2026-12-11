// ---------------------------------------------------------------------------
// KOKO — Settings & Privacy tab
// A Facebook-style, searchable settings hub surfaced from the ☰ drawer:
//  1. Account            — personal info (per-field visibility) + password/security
//  2. Privacy            — account mode, posting defaults, tagging, blocking
//  3. Connections        — who can find, friend, message & reach you
//  4. Preferences        — news feed, notifications, language & media
// Everything except the KOKO password lives in `profiles.user_settings` (RLS).
// Admin stays anonymous (App Logo + "KOKO" • OFFICIAL ADMIN) but keeps full
// Admin Dashboard access.
// ---------------------------------------------------------------------------
import {
  Bell,
  Globe2,
  Languages,
  Link as LinkIcon,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { CampusLine } from '../components/identity'
import { Avatar, OfficialAdminBadge, SectionHeader } from '../components/ui'
import { VerificationCard } from '../components/VerificationCard'
import type { NavKey } from '../components/nav'
import { COUNTRIES, flagEmoji } from '../data/nigeria'
import { cx } from '../lib/utils'
import { useApp } from '../store/AppContext'
import type {
  AudienceVisibility,
  FriendRequestPolicy,
  InteractionPermission,
  MessagePolicy,
} from '../types'

const VIS_OPTIONS: { value: AudienceVisibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'friends', label: 'Friends' },
  { value: 'only_me', label: 'Only Me' },
]
/** Public / Friends Only — the two choices for default post & story audience. */
const DEFAULT_AUDIENCE_OPTIONS: { value: AudienceVisibility; label: string }[] = [
  { value: 'public', label: 'Public' },
  { value: 'friends', label: 'Friends Only' },
]
const INTERACTION_OPTIONS: { value: InteractionPermission; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'friends', label: 'Friends Only' },
]
const FRIEND_REQUEST_OPTIONS: { value: FriendRequestPolicy; label: string }[] = [
  { value: 'everyone', label: 'Everyone on KOKO' },
  { value: 'same_university', label: 'Same University Only' },
]
const MESSAGE_OPTIONS: { value: MessagePolicy; label: string }[] = [
  { value: 'friends', label: 'Friends Only' },
  { value: 'everyone', label: 'Everyone' },
]
const LANGUAGES = ['English (UK)', 'English (US)', 'Nigerian Pidgin', 'French', 'Arabic']
/** All 54 African countries (flag + name), sourced from the shared catalogue. */
const REGIONS = COUNTRIES.map((c) => ({ value: c.name, label: `${flagEmoji(c.code)} ${c.name}` }))

/** Compact dropdown used for every audience / policy selector. */
function Select<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-cocoa focus:border-coral focus:outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

/** Coral toggle switch. */
function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-coral' : 'bg-line',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
          checked ? 'left-[22px]' : 'left-0.5',
        )}
      />
    </button>
  )
}

/** One setting row: label + hint on the left, control on the right. */
function Row({
  label,
  hint,
  action,
  hidden,
}: {
  label: string
  hint?: string
  action: ReactNode
  hidden?: boolean
}) {
  if (hidden) return null
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-cocoa">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-taupe">{hint}</p>}
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  )
}

/** A labelled text input with an optional per-field visibility selector. */
function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  visibility,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  visibility?: ReactNode
}) {
  return (
    <div className="space-y-1 py-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold uppercase tracking-wide text-taupe">{label}</label>
        {visibility}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
      />
    </div>
  )
}

/** Editable chip list (prioritised departments, muted keywords / people). */
function ChipList({
  values,
  placeholder,
  onAdd,
  onRemove,
}: {
  values: string[]
  placeholder: string
  onAdd: (value: string) => void
  onRemove: (value: string) => void
}) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const v = draft.trim()
    if (v && !values.includes(v)) onAdd(v)
    setDraft('')
  }
  return (
    <div className="py-2">
      <div className="flex items-center gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
        />
        <button
          type="button"
          onClick={add}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-coral/10 text-coral hover:bg-coral/20"
          aria-label="Add"
        >
          <Plus size={15} />
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((v) => (
            <button key={v} type="button" onClick={() => onRemove(v)} className="chip" title="Remove">
              {v} <X size={11} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** A titled settings card, hidden entirely when it doesn't match the search. */
function Section({
  title,
  icon: Icon,
  show,
  children,
}: {
  title: string
  icon: typeof UserIcon
  show: boolean
  children: ReactNode
}) {
  if (!show) return null
  return (
    <section className="card p-4">
      <h3 className="mb-1 flex items-center gap-2 font-display text-sm font-extrabold text-cocoa">
        <Icon size={16} className="text-coral" /> {title}
      </h3>
      <div className="divide-y divide-line">{children}</div>
    </section>
  )
}

export function SettingsPage({ onNavigate }: { onNavigate: (tab: NavKey) => void }) {
  const { user, isAdmin, signOut, branding, settings, saveSettings, changePassword, updateMyProfile } =
    useApp()

  const [query, setQuery] = useState('')
  const [acct, setAcct] = useState({
    name: user?.name ?? '',
    bio: user?.bio ?? '',
    quote: user?.favoriteQuote ?? '',
    relationshipStatus: user?.settings.account.relationshipStatus ?? '',
    family: user?.settings.account.family ?? '',
    birthday: user?.settings.account.birthday ?? '',
    website: user?.settings.account.website ?? '',
    phone: user?.settings.account.phone ?? '',
  })
  const [savingAcct, setSavingAcct] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 2800)
    return () => window.clearTimeout(t)
  }, [notice])

  if (!user) return null

  const q = query.trim().toLowerCase()
  const show = (...keys: string[]) => !q || keys.join(' ').toLowerCase().includes(q)

  const setAcctField = (key: keyof typeof acct, value: string) =>
    setAcct((prev) => ({ ...prev, [key]: value }))

  const saveAccount = async () => {
    setSavingAcct(true)
    try {
      const name = acct.name.trim()
      // Bio + favourite quote live on `public.profiles` (single source of truth).
      const profilePatch: { name?: string; bio: string; favoriteQuote: string } = {
        bio: acct.bio.trim(),
        favoriteQuote: acct.quote.trim(),
      }
      if (name && name !== user.name) profilePatch.name = name
      await updateMyProfile(profilePatch)
      await saveSettings({
        account: {
          relationshipStatus: acct.relationshipStatus,
          family: acct.family,
          birthday: acct.birthday,
          website: acct.website,
          phone: acct.phone,
        },
      })
      setNotice('Account information saved')
    } catch {
      setNotice('Could not save your changes')
    } finally {
      setSavingAcct(false)
    }
  }

  const submitPassword = async () => {
    if (newPassword.length < 6) {
      setNotice('Password must be at least 6 characters')
      return
    }
    setPwBusy(true)
    try {
      await changePassword(newPassword)
      setNewPassword('')
      setNotice('Password updated')
    } catch {
      setNotice('Could not update your password')
    } finally {
      setPwBusy(false)
    }
  }

  // Quick links into the rest of the app.
  const quickLinks: { icon: typeof UserIcon; label: string; sub: string; tab: NavKey }[] = [
    { icon: UserIcon, label: 'Edit profile', sub: 'Photo, cover & details', tab: 'profile' },
    { icon: Bell, label: 'Notifications', sub: 'Alerts & mentions', tab: 'notifications' },
    { icon: Users, label: 'Friends', sub: 'Requests & classmates', tab: 'friends' },
    { icon: MessageCircle, label: 'Messages', sub: 'Chats & group DMs', tab: 'messages' },
  ]

  return (
    <div className="space-y-5">
      <SectionHeader title="Settings & Privacy" subtitle={`Manage your ${branding.appName} account.`} />

      {/* Notice banner */}
      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-coral/30 bg-coral/10 px-4 py-2.5 text-xs font-semibold text-coral">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Account card */}
      <section className="card flex items-center gap-3 p-4">
        <Avatar author={user} size={56} />
        <div className="min-w-0 flex-1">
          {isAdmin ? (
            <>
              <p className="truncate font-display text-lg font-extrabold text-cocoa">KOKO</p>
              <span className="mt-0.5 inline-block">
                <OfficialAdminBadge label="OFFICIAL ADMIN" />
              </span>
            </>
          ) : (
            <>
              <p className="truncate font-display text-lg font-extrabold text-cocoa">{user.name}</p>
              <CampusLine
                nationality={user.nationality}
                nationalityCode={user.nationalityCode}
                university={user.university}
                department={user.department}
                className="mt-0.5"
              />
            </>
          )}
        </div>
      </section>

      {/* Get Verified / Upgrade Badge */}
      <VerificationCard />

      {/* Search */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-taupe" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search settings…"
          className="w-full rounded-2xl border border-line bg-white py-3 pl-10 pr-10 text-sm text-cocoa placeholder:text-taupe/70 focus:border-coral focus:outline-none"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-taupe hover:text-coral"
            aria-label="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {q && (
        <p className="px-1 text-xs text-taupe">
          Showing settings matching “{query.trim()}”.{' '}
          <button onClick={() => setQuery('')} className="font-semibold text-coral">
            Clear
          </button>
        </p>
      )}

      {/* Admin — full Admin Dashboard access; personal fields stay hidden */}
      {isAdmin && (
        <Section title="Admin" icon={ShieldCheck} show={show('admin dashboard branding users controls official')}>
          <button
            onClick={() => onNavigate('admin')}
            className="flex w-full items-center gap-3 rounded-2xl py-3 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
              <ShieldCheck size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-cocoa">Admin Dashboard</span>
              <span className="block truncate text-xs text-taupe">Branding, users, approvals & controls</span>
            </span>
          </button>
        </Section>
      )}

      {/* 1 — Account: personal information (hidden for the anonymous admin) */}
      {!isAdmin && (
        <Section
          title="Personal & Account Information"
          icon={UserIcon}
          show={show(
            'personal account information name bio quote relationship family birthday website email phone full name',
          )}
        >
          <div className="pb-1 pt-2">
            <TextField
              label="Full name"
              value={acct.name}
              onChange={(v) => setAcctField('name', v)}
              placeholder="Your full name"
              visibility={
                <Select
                  value={settings.account.visibility.name}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { name: v } } })}
                />
              }
            />
            <TextField
              label="Display bio"
              value={acct.bio}
              onChange={(v) => setAcctField('bio', v)}
              placeholder="A short line about you"
              visibility={
                <Select
                  value={settings.account.visibility.bio}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { bio: v } } })}
                />
              }
            />
            <TextField
              label="Favourite quote"
              value={acct.quote}
              onChange={(v) => setAcctField('quote', v)}
              placeholder="Words you live by"
              visibility={
                <Select
                  value={settings.account.visibility.quote}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { quote: v } } })}
                />
              }
            />
            <TextField
              label="Relationship status"
              value={acct.relationshipStatus}
              onChange={(v) => setAcctField('relationshipStatus', v)}
              placeholder="Single, In a relationship…"
              visibility={
                <Select
                  value={settings.account.visibility.relationshipStatus}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { relationshipStatus: v } } })}
                />
              }
            />
            <TextField
              label="Family / campus links"
              value={acct.family}
              onChange={(v) => setAcctField('family', v)}
              placeholder="Siblings on campus, halls, associations…"
              visibility={
                <Select
                  value={settings.account.visibility.family}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { family: v } } })}
                />
              }
            />
            <TextField
              label="Birthday"
              type="date"
              value={acct.birthday}
              onChange={(v) => setAcctField('birthday', v)}
              visibility={
                <Select
                  value={settings.account.visibility.birthday}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { birthday: v } } })}
                />
              }
            />
            <TextField
              label="Website / social link"
              type="url"
              value={acct.website}
              onChange={(v) => setAcctField('website', v)}
              placeholder="https://…"
              visibility={
                <Select
                  value={settings.account.visibility.website}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { website: v } } })}
                />
              }
            />
            <TextField
              label="Phone number"
              type="tel"
              value={acct.phone}
              onChange={(v) => setAcctField('phone', v)}
              placeholder="+234…"
            />
            <div className="pt-2">
              <button onClick={() => void saveAccount()} disabled={savingAcct} className="btn-primary disabled:opacity-50">
                {savingAcct ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </Section>
      )}

      {/* 1b — Password & Security */}
      <Section title="Password & Security" icon={Lock} show={show('password security change session sign out log out')}>
        <div className="space-y-3 py-3">
          <p className="text-xs text-taupe">
            Choose a strong password you don't use anywhere else. You'll stay signed in on this device.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-cocoa placeholder:text-taupe/60 focus:border-coral focus:outline-none"
            />
            <button
              onClick={() => void submitPassword()}
              disabled={pwBusy || newPassword.length === 0}
              className="btn-primary shrink-0 disabled:opacity-50"
            >
              {pwBusy ? 'Updating…' : 'Update'}
            </button>
          </div>
        </div>
        <Row
          label="Active session"
          hint="You are signed in on this device"
          hidden={!show('session devices')}
          action={
            <button onClick={() => void signOut()} className="btn-ghost text-coral">
              <LogOut size={14} /> Sign out
            </button>
          }
        />
      </Section>

      {/* 2 — Privacy: account mode, posting defaults & interaction rules */}
      {!isAdmin && (
        <>
          <Section
            title="Privacy"
            icon={Globe2}
            show={show('privacy account mode standard private profile public friends post story audience tag comment')}
          >
            <Row
              label={settings.privacy.accountMode === 'private' ? 'Private Profile' : 'Standard Campus Profile'}
              hint={
                settings.privacy.accountMode === 'private'
                  ? 'Only accepted friends see your posts, stories and friend list. Your name, university and photo still show in search so friends can add you.'
                  : 'Open discovery — classmates and students across Nigeria can find and connect with you.'
              }
              hidden={!show('account mode standard private profile')}
              action={
                <Toggle
                  checked={settings.privacy.accountMode === 'private'}
                  onChange={(v) => void saveSettings({ privacy: { accountMode: v ? 'private' : 'standard' } })}
                />
              }
            />
            <Row
              label="Default post audience"
              hint="Applies to future posts — switch any post to Friends Only or Only Me in the composer"
              hidden={!show('default post audience public friends')}
              action={
                <Select
                  value={settings.privacy.defaultPostAudience}
                  options={DEFAULT_AUDIENCE_OPTIONS}
                  onChange={(v) => void saveSettings({ privacy: { defaultPostAudience: v } })}
                />
              }
            />
            <Row
              label="Default story audience"
              hint="Applies to your future 24-hour stories"
              hidden={!show('default story audience 24h')}
              action={
                <Select
                  value={settings.privacy.storyAudience}
                  options={DEFAULT_AUDIENCE_OPTIONS}
                  onChange={(v) => void saveSettings({ privacy: { storyAudience: v } })}
                />
              }
            />
            <Row
              label="Who can @tag you in posts"
              hidden={!show('tag mention @ mention')}
              action={
                <Select
                  value={settings.privacy.tagPermission}
                  options={INTERACTION_OPTIONS}
                  onChange={(v) => void saveSettings({ privacy: { tagPermission: v } })}
                />
              }
            />
            <Row
              label="Who can comment on your posts"
              hidden={!show('comment comments')}
              action={
                <Select
                  value={settings.privacy.comments}
                  options={INTERACTION_OPTIONS}
                  onChange={(v) => void saveSettings({ privacy: { comments: v } })}
                />
              }
            />
          </Section>

          <Section
            title="Who Can Contact & Find You"
            icon={Users}
            show={show('contact find friend requests message dm direct email phone visibility')}
          >
            <Row
              label="Friend requests"
              hidden={!show('friend requests add')}
              action={
                <Select
                  value={settings.connecting.friendRequests}
                  options={FRIEND_REQUEST_OPTIONS}
                  onChange={(v) => void saveSettings({ connecting: { friendRequests: v } })}
                />
              }
            />
            <Row
              label="Direct messages"
              hint="KOKO Admin and Marketplace vendors can always reach you"
              hidden={!show('message direct dm inbox')}
              action={
                <Select
                  value={settings.connecting.messages}
                  options={MESSAGE_OPTIONS}
                  onChange={(v) => void saveSettings({ connecting: { messages: v } })}
                />
              }
            />
            <Row
              label="Email visibility"
              hint={user.email}
              hidden={!show('email')}
              action={
                <Select
                  value={settings.account.visibility.email}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { email: v } } })}
                />
              }
            />
            <Row
              label="Phone visibility"
              hint={acct.phone || 'Add a phone number in Personal & Account Information'}
              hidden={!show('phone')}
              action={
                <Select
                  value={settings.account.visibility.phone}
                  options={VIS_OPTIONS}
                  onChange={(v) => void saveSettings({ account: { visibility: { phone: v } } })}
                />
              }
            />
          </Section>

          <Section title="Blocked Users" icon={Lock} show={show('block blocked users block list')}>
            <div className="py-2">
              <p className="mb-1 text-xs text-taupe">
                People you block can no longer view your profile, message you or interact with your posts.
              </p>
              <ChipList
                values={settings.privacy.blockedUsers}
                placeholder="Name or @handle to block"
                onAdd={(v) => void saveSettings({ privacy: { blockedUsers: [...settings.privacy.blockedUsers, v] } })}
                onRemove={(v) =>
                  void saveSettings({
                    privacy: { blockedUsers: settings.privacy.blockedUsers.filter((x) => x !== v) },
                  })
                }
              />
            </div>
          </Section>
        </>
      )}

      {/* 4 — Preferences */}
      <Section
        title="News Feed Preferences"
        icon={Sparkles}
        show={show('news feed preferences prioritise departments communities muted keywords users')}
      >
        <div className="py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-taupe">Prioritised departments / communities</p>
          <p className="mb-1 mt-0.5 text-xs text-taupe">See more of these first in your feed.</p>
          <ChipList
            values={settings.preferences.priorityDepartments}
            placeholder="e.g. Computer Science"
            onAdd={(v) =>
              void saveSettings({ preferences: { priorityDepartments: [...settings.preferences.priorityDepartments, v] } })
            }
            onRemove={(v) =>
              void saveSettings({
                preferences: { priorityDepartments: settings.preferences.priorityDepartments.filter((x) => x !== v) },
              })
            }
          />
        </div>
        <div className="py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-taupe">Muted keywords</p>
          <p className="mb-1 mt-0.5 text-xs text-taupe">Hide posts containing these words.</p>
          <ChipList
            values={settings.preferences.mutedKeywords}
            placeholder="e.g. spoilers"
            onAdd={(v) => void saveSettings({ preferences: { mutedKeywords: [...settings.preferences.mutedKeywords, v] } })}
            onRemove={(v) =>
              void saveSettings({
                preferences: { mutedKeywords: settings.preferences.mutedKeywords.filter((x) => x !== v) },
              })
            }
          />
        </div>
        <div className="py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-taupe">Muted people</p>
          <p className="mb-1 mt-0.5 text-xs text-taupe">Hide posts from these people or handles.</p>
          <ChipList
            values={settings.preferences.mutedUsers}
            placeholder="Name or @handle"
            onAdd={(v) => void saveSettings({ preferences: { mutedUsers: [...settings.preferences.mutedUsers, v] } })}
            onRemove={(v) =>
              void saveSettings({ preferences: { mutedUsers: settings.preferences.mutedUsers.filter((x) => x !== v) } })
            }
          />
        </div>
      </Section>

      <Section
        title="Notifications"
        icon={Bell}
        show={show('notifications alerts likes comments mentions friend requests marketplace challenges push')}
      >
        <Row
          label="Likes on your posts"
          hidden={!show('likes')}
          action={
            <Toggle
              checked={settings.preferences.notifications.likes}
              onChange={(v) => void saveSettings({ preferences: { notifications: { likes: v } } })}
            />
          }
        />
        <Row
          label="Comments"
          hidden={!show('comments')}
          action={
            <Toggle
              checked={settings.preferences.notifications.comments}
              onChange={(v) => void saveSettings({ preferences: { notifications: { comments: v } } })}
            />
          }
        />
        <Row
          label="Mentions (@)"
          hidden={!show('mentions tag')}
          action={
            <Toggle
              checked={settings.preferences.notifications.mentions}
              onChange={(v) => void saveSettings({ preferences: { notifications: { mentions: v } } })}
            />
          }
        />
        <Row
          label="Friend requests"
          hidden={!show('friend requests')}
          action={
            <Toggle
              checked={settings.preferences.notifications.friendRequests}
              onChange={(v) => void saveSettings({ preferences: { notifications: { friendRequests: v } } })}
            />
          }
        />
        <Row
          label="Marketplace approvals"
          hidden={!show('marketplace approvals listing')}
          action={
            <Toggle
              checked={settings.preferences.notifications.marketplace}
              onChange={(v) => void saveSettings({ preferences: { notifications: { marketplace: v } } })}
            />
          }
        />
        <Row
          label="Daily Challenges"
          hint="New challenge & luck draws"
          hidden={!show('daily challenges luck')}
          action={
            <Toggle
              checked={settings.preferences.notifications.challenges}
              onChange={(v) => void saveSettings({ preferences: { notifications: { challenges: v } } })}
            />
          }
        />
      </Section>

      <Section
        title="Language & Region"
        icon={Languages}
        show={show('language region english locale country')}
      >
        <Row
          label="Language"
          hidden={!show('language')}
          action={
            <Select
              value={settings.preferences.language}
              options={LANGUAGES.map((l) => ({ value: l, label: l }))}
              onChange={(v) => void saveSettings({ preferences: { language: v } })}
            />
          }
        />
        <Row
          label="Region"
          hidden={!show('region country')}
          action={
            <Select
              value={settings.preferences.region}
              options={REGIONS}
              onChange={(v) => void saveSettings({ preferences: { region: v } })}
            />
          }
        />
      </Section>

      <Section title="Media & Data Saver" icon={LinkIcon} show={show('media data saver auto-play autoplay video image quality')}>
        <Row
          label="Auto-play videos"
          hidden={!show('auto-play autoplay video')}
          action={
            <Toggle
              checked={settings.preferences.autoplay}
              onChange={(v) => void saveSettings({ preferences: { autoplay: v } })}
            />
          }
        />
        <Row
          label="Data Saver"
          hint="Compress media & load lighter images"
          hidden={!show('data saver image quality compression')}
          action={
            <Toggle
              checked={settings.preferences.dataSaver}
              onChange={(v) => void saveSettings({ preferences: { dataSaver: v } })}
            />
          }
        />
      </Section>

      {/* Quick links into the rest of the app */}
      <Section title="More on KOKO" icon={Store} show={show('more profile friends messages notifications edit profile')}>
        {quickLinks.map((r) => (
          <button
            key={r.tab}
            onClick={() => onNavigate(r.tab)}
            className="flex w-full items-center gap-3 rounded-2xl py-3 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
              <r.icon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-cocoa">{r.label}</span>
              <span className="block truncate text-xs text-taupe">{r.sub}</span>
            </span>
          </button>
        ))}
        <button onClick={() => onNavigate('friday')} className="flex w-full items-center gap-3 rounded-2xl py-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-coral/10 text-coral">
            <Moon size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-cocoa">Friday Night Tea Room</span>
            <span className="block truncate text-xs text-taupe">Portal & privacy</span>
          </span>
        </button>
      </Section>

      <button onClick={() => void signOut()} className="btn-ghost w-full justify-center text-coral">
        <LogOut size={15} /> Log Out
      </button>
    </div>
  )
}
