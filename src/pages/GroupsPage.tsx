// ---------------------------------------------------------------------------
// KOKO — Groups tab
// Browse and search campus groups, create your own, join public groups (or
// request to join private ones) and post inside a group feed. Owners and KOKO
// admins can approve join requests or delete a group. All reads/writes are
// protected by RLS in Supabase.
// ---------------------------------------------------------------------------
import {
  ArrowLeft,
  Check,
  Globe,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PostCard } from '../components/PostCard'
import { Avatar, EmptyState, Modal, SectionHeader } from '../components/ui'
import * as db from '../lib/db'
import { BUCKETS, uploadToBucket } from '../lib/supabase'
import { fileToDataUrl } from '../lib/utils'
import { useApp } from '../store/AppContext'
import { isGroupMember } from '../types'
import type { Author, Group, GroupMember } from '../types'

const GROUP_CATEGORIES = [
  'General',
  'Academics',
  'Hostel Life',
  'Sports',
  'Faith',
  'Creatives',
  'Business',
  'Social',
]

const EMPTY_FORM = {
  name: '',
  description: '',
  category: 'General',
  privacy: 'public' as 'public' | 'private',
}

export function GroupsPage() {
  const { user, isAdmin, groups, myGroups, activeGroupId, openGroup, createGroup, joinGroup, deleteGroup } =
    useApp()

  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [createBusy, setCreateBusy] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Group | null>(null)
  const coverRef = useRef<HTMLInputElement>(null)

  const activeGroup = activeGroupId ? groups.find((g) => g.id === activeGroupId) ?? null : null

  const visible = useMemo(() => {
    const base = scope === 'mine' ? myGroups : groups
    const q = query.trim().toLowerCase()
    if (!q) return base
    return base.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q),
    )
  }, [groups, myGroups, query, scope])

  if (activeGroup) return <GroupView group={activeGroup} />

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setCoverFile(null)
    setCoverPreview(null)
    if (coverRef.current) coverRef.current.value = ''
  }

  const submitCreate = async () => {
    if (!form.name.trim() || createBusy || !user) return
    setCreateBusy(true)
    try {
      let coverUrl: string | undefined
      if (coverFile) coverUrl = await uploadToBucket(BUCKETS.posts, user.id, 'group-covers', coverFile)
      await createGroup({
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category,
        privacy: form.privacy,
        coverUrl,
      })
      resetForm()
      setCreateOpen(false)
    } finally {
      setCreateBusy(false)
    }
  }

  const join = async (group: Group) => {
    setBusyId(group.id)
    try {
      await joinGroup(group.id, group.privacy)
    } finally {
      setBusyId(null)
    }
  }

  const removeGroup = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await deleteGroup(deleteTarget.id)
    } finally {
      setBusyId(null)
      setDeleteTarget(null)
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Groups"
        subtitle="Find your people — or start a community of your own."
        action={
          <button onClick={() => setCreateOpen(true)} className="btn-primary py-2 text-xs">
            <Plus size={14} /> Create
          </button>
        }
      />

      {/* Search */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search groups by name, category or description"
          className="w-full rounded-2xl border border-line bg-white py-3 pl-10 pr-4 text-sm focus:border-coral focus:outline-none"
        />
      </div>

      {/* Scope toggle */}
      <div className="flex rounded-full border border-line bg-white p-1">
        {(
          [
            { key: 'all', label: `All groups · ${groups.length}` },
            { key: 'mine', label: `My groups · ${myGroups.length}` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            onClick={() => setScope(item.key)}
            className={`flex-1 rounded-full py-2 text-xs font-bold transition-colors ${
              scope === item.key ? 'bg-coral text-white' : 'text-taupe'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Group list */}
      {visible.length === 0 ? (
        <EmptyState
          emoji="👥"
          title={scope === 'mine' ? "You haven't joined any groups" : 'No groups yet'}
          hint={
            scope === 'mine'
              ? 'Browse all groups and join the ones that fit you.'
              : 'Be the first — tap Create to start a community.'
          }
          action={{ label: 'Create a group', onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((g) => {
            const isOwner = g.myRole === 'owner'
            return (
              <li key={g.id} className="card overflow-hidden">
                {g.coverUrl ? (
                  <img src={g.coverUrl} alt={g.name} className="h-28 w-full object-cover" />
                ) : (
                  <div className="flex h-24 items-center justify-center bg-gradient-to-br from-coral/20 via-cream to-amber-100">
                    <Users size={32} className="text-coral" />
                  </div>
                )}
                <div className="p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate font-bold text-cocoa">{g.name}</h3>
                    <span className="chip border-coral/30 bg-coral/5 text-coral">{g.category}</span>
                    <span className="chip">
                      {g.privacy === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                      {g.privacy === 'private' ? 'Private' : 'Public'}
                    </span>
                  </div>
                  {g.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-taupe">{g.description}</p>
                  )}
                  <p className="mt-1 text-[11px] text-taupe">
                    {g.memberCount} member{g.memberCount === 1 ? '' : 's'}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    {isGroupMember(g.myMembership) ? (
                      <button onClick={() => void openGroup(g.id)} className="btn-primary py-2 text-xs">
                        Open
                      </button>
                    ) : g.myMembership === 'pending' ? (
                      <span className="chip">
                        <Check size={12} /> Request pending
                      </span>
                    ) : g.myMembership === 'invited' ? (
                      <button onClick={() => void openGroup(g.id)} className="btn-primary py-2 text-xs">
                        <Mail size={12} /> You're invited
                      </button>
                    ) : isAdmin ? (
                      <button onClick={() => void openGroup(g.id)} className="btn-primary py-2 text-xs">
                        Open
                      </button>
                    ) : g.privacy === 'private' ? (
                      <span className="chip" title="Private groups are invite-only">
                        <Lock size={12} /> Invite only
                      </span>
                    ) : (
                      <button
                        onClick={() => void join(g)}
                        disabled={busyId === g.id}
                        className="btn-primary py-2 text-xs disabled:opacity-40"
                      >
                        Join group
                      </button>
                    )}
                    {(isOwner || isAdmin) && (
                      <button
                        onClick={() => setDeleteTarget(g)}
                        className="ml-auto shrink-0 rounded-full p-2 text-taupe hover:bg-cream hover:text-coral"
                        aria-label={`Delete ${g.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Create group */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a group"
        footer={
          <div className="flex gap-2">
            <button onClick={() => setCreateOpen(false)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void submitCreate()}
              disabled={!form.name.trim() || createBusy}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              {createBusy ? 'Creating…' : 'Create group'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">Name</span>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. CSC 301 Study Circle"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Description
            </span>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="What is this group about?"
              className="w-full resize-none rounded-xl border border-line bg-white px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
          </label>

          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Category
            </span>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {GROUP_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  className={`chip whitespace-nowrap ${form.category === cat ? 'chip-active' : ''}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-taupe">Privacy</span>
            <div className="flex gap-2">
              {(
                [
                  { key: 'public', label: 'Public', hint: 'Anyone can join' },
                  { key: 'private', label: 'Private · Invite only', hint: 'You invite members' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, privacy: opt.key }))}
                  className={`flex flex-1 flex-col items-start rounded-2xl border p-3 text-left ${
                    form.privacy === opt.key ? 'border-coral bg-coral/5' : 'border-line bg-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold text-cocoa">
                    {opt.key === 'private' ? <Lock size={13} /> : <Globe size={13} />} {opt.label}
                  </span>
                  <span className="text-[11px] text-taupe">{opt.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-taupe">
              Cover photo (optional)
            </span>
            {coverPreview ? (
              <div className="relative overflow-hidden rounded-2xl border border-line">
                <img src={coverPreview} alt="Cover preview" className="h-36 w-full object-cover" />
                <button
                  onClick={() => {
                    setCoverFile(null)
                    setCoverPreview(null)
                    if (coverRef.current) coverRef.current.value = ''
                  }}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-cocoa/70 text-white"
                  aria-label="Remove cover"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => coverRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-white py-6 text-xs font-semibold text-taupe hover:text-coral"
              >
                <ImagePlus size={16} /> Upload a cover photo
              </button>
            )}
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                const picked = e.target.files?.[0]
                if (picked?.type.startsWith('image/')) {
                  setCoverFile(picked)
                  setCoverPreview(await fileToDataUrl(picked))
                }
              }}
            />
          </div>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete group"
        footer={
          <div className="flex gap-2">
            <button onClick={() => setDeleteTarget(null)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void removeGroup()}
              disabled={busyId === deleteTarget?.id}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              Delete group
            </button>
          </div>
        }
      >
        <p className="text-sm text-taupe">
          Deleting “{deleteTarget?.name}” removes it and its posts for everyone. This can't be undone.
        </p>
      </Modal>
    </div>
  )
}

/** A single group: header, members, join requests and the group post feed. */
function GroupView({ group }: { group: Group }) {
  const {
    user,
    isAdmin,
    groupPosts,
    closeGroup,
    joinGroup,
    leaveGroup,
    addGroupPost,
    deleteGroup,
    approveGroupMember,
    inviteToGroup,
    respondToGroupInvite,
    searchStudents,
  } = useApp()

  const [members, setMembers] = useState<GroupMember[]>([])
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [approveId, setApproveId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteQuery, setInviteQuery] = useState('')
  const [inviteResults, setInviteResults] = useState<Author[]>([])
  const [inviteBusy, setInviteBusy] = useState<string | null>(null)
  const [inviteSent, setInviteSent] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  const isMember = isGroupMember(group.myMembership)
  const canPost = isMember || isAdmin
  const canModerate = group.myRole === 'owner' || isAdmin
  const pending = members.filter((m) => m.status === 'pending')
  const invited = members.filter((m) => m.status === 'invited')
  const activeMembers = members.filter((m) => m.status === 'active' || m.status === 'accepted')

  const refreshMembers = useCallback(async () => {
    setMembers(await db.loadGroupMembers(group.id))
  }, [group.id])

  useEffect(() => {
    void refreshMembers()
  }, [refreshMembers])

  // Live student search for the invite picker (owner/admin only).
  useEffect(() => {
    if (!inviteOpen) return
    let active = true
    const timer = window.setTimeout(async () => {
      const res = await searchStudents(inviteQuery)
      if (active) setInviteResults(res)
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [inviteOpen, inviteQuery, searchStudents, user])

  const memberIds = useMemo(() => new Set(members.map((m) => m.user.id)), [members])

  const sendInvite = async (studentId: string) => {
    setInviteBusy(studentId)
    try {
      await inviteToGroup(group.id, studentId)
      setInviteSent((prev) => (prev.includes(studentId) ? prev : [...prev, studentId]))
      await refreshMembers()
    } finally {
      setInviteBusy(null)
    }
  }

  const clearImage = () => {
    setFile(null)
    setPreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const submit = async () => {
    const body = text.trim()
    if ((!body && !file) || busy || !canPost) return
    setBusy(true)
    try {
      let imageUrl: string | undefined
      if (file && user) imageUrl = await uploadToBucket(BUCKETS.posts, user.id, 'groups', file)
      await addGroupPost(group.id, { text: body, imageUrl })
      setText('')
      clearImage()
    } finally {
      setBusy(false)
    }
  }

  const approve = async (memberId: string) => {
    setApproveId(memberId)
    try {
      await approveGroupMember(group.id, memberId)
      await refreshMembers()
    } finally {
      setApproveId(null)
    }
  }

  const removeGroup = async () => {
    setDeleteBusy(true)
    try {
      await deleteGroup(group.id)
    } finally {
      setDeleteBusy(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="space-y-5">
      <button onClick={closeGroup} className="chip">
        <ArrowLeft size={13} /> All groups
      </button>

      {/* Group header */}
      <section className="card overflow-hidden">
        {group.coverUrl ? (
          <img src={group.coverUrl} alt={group.name} className="h-32 w-full object-cover" />
        ) : (
          <div className="flex h-28 items-center justify-center bg-gradient-to-br from-coral/20 via-cream to-amber-100">
            <Users size={36} className="text-coral" />
          </div>
        )}
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-extrabold text-cocoa">{group.name}</h1>
            <span className="chip border-coral/30 bg-coral/5 text-coral">{group.category}</span>
            <span className="chip">
              {group.privacy === 'private' ? <Lock size={12} /> : <Globe size={12} />}
              {group.privacy === 'private' ? 'Private' : 'Public'}
            </span>
          </div>
          {group.description && <p className="mt-2 text-sm text-cocoa/90">{group.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-taupe">
            <span className="inline-flex items-center gap-1">
              <Users size={11} /> {group.memberCount} member{group.memberCount === 1 ? '' : 's'}
            </span>
            <span className="inline-flex items-center gap-1">
              Created by <Avatar author={group.creator} size={16} /> {group.creator.name}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isMember ? (
              <button onClick={() => void leaveGroup(group.id)} className="btn-ghost py-2 text-xs">
                <LogOut size={13} /> Leave group
              </button>
            ) : group.myMembership === 'invited' ? (
              <span className="chip border-coral/30 bg-coral/5 text-coral">
                <Mail size={12} /> You're invited
              </span>
            ) : group.privacy === 'private' && !isAdmin ? (
              <span className="chip" title="Private groups are invite-only">
                <Lock size={12} /> Invite only
              </span>
            ) : (
              <button onClick={() => void joinGroup(group.id, group.privacy)} className="btn-primary py-2 text-xs">
                Join group
              </button>
            )}
            {canModerate && group.privacy === 'private' && (
              <button onClick={() => setInviteOpen(true)} className="btn-primary py-2 text-xs">
                <UserPlus size={13} /> Invite students
              </button>
            )}
            {canModerate && (
              <button onClick={() => setConfirmDelete(true)} className="btn-ghost py-2 text-xs text-coral">
                <Trash2 size={13} /> Delete group
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Invitation banner (invited student) */}
      {group.myMembership === 'invited' && (
        <section className="card flex flex-wrap items-center gap-3 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coral/10 text-coral">
            <Mail size={17} />
          </span>
          <p className="min-w-0 flex-1 text-sm text-cocoa">
            You've been invited to join <span className="font-bold">{group.name}</span>.
          </p>
          <button
            onClick={() => void respondToGroupInvite(group.id, true)}
            className="btn-primary py-2 text-xs"
          >
            <Check size={13} /> Accept
          </button>
          <button
            onClick={() => void respondToGroupInvite(group.id, false)}
            className="btn-ghost py-2 text-xs"
          >
            Decline
          </button>
        </section>
      )}

      {/* Pending invites (owner/admin) */}
      {canModerate && invited.length > 0 && (
        <section className="card p-3">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">
            Invited · {invited.length}
          </p>
          <ul className="space-y-1">
            {invited.map((m) => (
              <li key={m.user.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={m.user} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{m.user.name}</p>
                  <p className="truncate text-xs text-taupe">{m.user.handle}</p>
                </div>
                <span className="chip shrink-0">Awaiting response</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Join requests (owner/admin) */}
      {canModerate && pending.length > 0 && (
        <section className="card p-3">
          <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">
            Join requests · {pending.length}
          </p>
          <ul className="space-y-1">
            {pending.map((m) => (
              <li key={m.user.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={m.user} size={38} />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-cocoa">{m.user.name}</p>
                <button
                  onClick={() => void approve(m.user.id)}
                  disabled={approveId === m.user.id}
                  className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40"
                >
                  <Check size={14} /> Approve
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Composer */}
      {canPost ? (
        <div className="card p-4">
          <div className="flex gap-3">
            <Avatar author={{ name: user?.name ?? 'You', isAdmin: user?.role === 'admin' }} size={40} />
            <div className="min-w-0 flex-1">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                placeholder={`Share something with ${group.name}…`}
                className="w-full resize-none bg-transparent text-sm text-cocoa placeholder:text-taupe/70 focus:outline-none"
              />
              {preview && (
                <div className="relative mt-2 overflow-hidden rounded-2xl border border-line">
                  <img src={preview} alt="Attachment preview" className="h-44 w-full object-cover" />
                  <button
                    onClick={clearImage}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-cocoa/70 text-white"
                    aria-label="Remove photo"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-line pt-3">
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-taupe hover:bg-cream hover:text-coral"
                >
                  <ImagePlus size={16} /> Photo
                </button>
                <button
                  onClick={() => void submit()}
                  disabled={busy || (!text.trim() && !file)}
                  className="btn-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Post
                </button>
              </div>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e: ChangeEvent<HTMLInputElement>) => {
              const picked = e.target.files?.[0]
              if (picked?.type.startsWith('image/')) {
                setFile(picked)
                setPreview(await fileToDataUrl(picked))
              }
            }}
          />
        </div>
      ) : (
        <div className="card flex items-center justify-between gap-3 p-4 text-sm text-taupe">
          {group.privacy === 'private' && !isAdmin
            ? 'This is a private group — you need an invite to post.'
            : 'Join this group to post.'}
          {group.privacy === 'private' && !isAdmin ? (
            <span className="chip shrink-0">
              <Lock size={12} /> Invite only
            </span>
          ) : (
            <button
              onClick={() => void joinGroup(group.id, group.privacy)}
              className="btn-primary py-2 text-xs"
            >
              Join group
            </button>
          )}
        </div>
      )}

      {/* Members */}
      <section className="card p-3">
        <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-taupe">
          Members · {activeMembers.length || group.memberCount}
        </p>
        {activeMembers.length === 0 ? (
          <p className="px-1 py-2 text-xs text-taupe">No members loaded yet.</p>
        ) : (
          <ul className="space-y-1">
            {activeMembers.map((m) => (
              <li key={m.user.id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                <Avatar author={m.user} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{m.user.name}</p>
                  {!m.user.isAdmin && <p className="truncate text-xs text-taupe">{m.user.handle}</p>}
                </div>
                {m.role === 'owner' && <span className="chip">Owner</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Group feed */}
      <section className="space-y-4">
        {groupPosts.length === 0 ? (
          <EmptyState
            emoji="📣"
            title="No group posts yet"
            hint={canPost ? 'Be the first to post something here.' : 'Join the group to start posting.'}
          />
        ) : (
          groupPosts.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </section>

      {/* Invite students (owner/admin, private groups) */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite students">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-taupe" />
          <input
            value={inviteQuery}
            onChange={(e) => setInviteQuery(e.target.value)}
            placeholder="Search students by name, handle or department…"
            className="w-full rounded-2xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm focus:border-coral focus:outline-none"
          />
        </div>
        <ul className="mt-3 space-y-1.5">
          {inviteResults.length === 0 ? (
            <li className="py-4 text-center text-sm text-taupe">Search for students to invite.</li>
          ) : (
            inviteResults.map((s) => {
              const already = memberIds.has(s.id)
              const sent = inviteSent.includes(s.id)
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-line px-2 py-2">
                  <Avatar author={s} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-cocoa">{s.name}</p>
                    <p className="truncate text-xs text-taupe">{s.handle}</p>
                  </div>
                  <button
                    onClick={() => void sendInvite(s.id)}
                    disabled={already || sent || inviteBusy === s.id}
                    className="btn-primary shrink-0 py-2 text-xs disabled:opacity-40"
                  >
                    {already ? 'In group' : sent ? 'Invited' : (
                      <>
                        <UserPlus size={13} /> Invite
                      </>
                    )}
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete group"
        footer={
          <div className="flex gap-2">
            <button onClick={() => setConfirmDelete(false)} className="btn-ghost flex-1 justify-center">
              Cancel
            </button>
            <button
              onClick={() => void removeGroup()}
              disabled={deleteBusy}
              className="btn-primary flex-1 justify-center disabled:opacity-40"
            >
              Delete group
            </button>
          </div>
        }
      >
        <p className="text-sm text-taupe">
          Deleting “{group.name}” removes it and its posts for everyone. This can't be undone.
        </p>
      </Modal>
    </div>
  )
}
