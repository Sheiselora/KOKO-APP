// ---------------------------------------------------------------------------
// KOKO — Supabase data access layer
// ---------------------------------------------------------------------------
// One place that talks to Postgres + Storage + Auth. It maps snake_case rows to
// the friendly UI types in `src/types.ts`, and degrades to empty results when
// Supabase isn't configured (see `src/lib/supabase.ts`).
//
// Reads return `[]` / `null` on any error so the UI can render warm empty
// states instead of crashing. Writes return the new row (or null) so callers
// can refresh.
// ---------------------------------------------------------------------------

import { DEFAULT_BRANDING, DEFAULT_TAG_CATALOGUE, DEFAULT_USER_SETTINGS, DEFAULT_VERIFICATION_CONFIG, mergeUserSettings, mergeVerificationConfig } from './appConfig'
import type { DeepPartial, VerificationConfig } from './appConfig'
import { supabase } from './supabase'
import type {
  AnonymousPost,
  AppBranding,
  AppNotification,
  Author,
  CampusEvent,
  CategoryTag,
  Challenge,
  ChatMessage,
  Comment,
  Conversation,
  Course,
  DirectoryUser,
  FriendStatus,
  Friendship,
  Group,
  GroupMember,
  GroupMemberRole,
  GroupMemberStatus,
  LocationTag,
  LuckEntry,
  MarketplaceCategory,
  MarketplaceListing,
  ListingApprovalStatus,
  Meme,
  MemoryItem,
  Poll,
  Post,
  PostAudience,
  ReactionType,
  Role,
  Story,
  StoryGroup,
  StrikeLogEntry,
  StudyResource,
  TagCatalogue,
  TeaReaction,
  User,
  UserSettings,
  VerificationMetrics,
  VerificationPath,
  VerificationRequest,
  VerificationRequestStatus,
  VerificationTier,
} from '../types'

// --- Shared helpers ---------------------------------------------------------

/** Deterministic avatar gradient so DB profiles without a photo still look alive. */
const AVATAR_GRADIENTS = [
  'from-coral to-amber-400',
  'from-amber-400 to-coral',
  'from-violet-400 to-coral',
  'from-emerald-400 to-teal-500',
  'from-sky-400 to-indigo-500',
  'from-pink-400 to-coral',
  'from-coral to-rose-400',
]

export function gradientFor(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]
}

const EMPTY_REACTIONS: Record<ReactionType, number> = {
  love: 0,
  laugh: 0,
  like: 0,
  shock: 0,
  fire: 0,
  dislike: 0,
}

const EMPTY_TEA_REACTIONS: Record<TeaReaction, number> = {
  tea: 0,
  hot: 0,
  dead: 0,
  shocked: 0,
  savage: 0,
  cap: 0,
}

const asRows = <T>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : [])

/** True when a live Supabase client is connected. */
export const isLive = () => supabase !== null

// --- Row shapes -------------------------------------------------------------

interface ProfileRow {
  id: string
  name: string | null
  username: string | null
  email: string | null
  faculty: string | null
  department: string | null
  level: string | null
  nationality: string | null
  nationality_code: string | null
  university: string | null
  skills: string[] | null
  avatar_url: string | null
  cover_url: string | null
  bio: string | null
  favorite_quote: string | null
  connection_tag: string | null
  role: string | null
  stamps_count: number | null
  challenge_wins: number | null
  strikes_count: number | null
  user_settings: unknown | null
  created_at: string | null
  verification_stage: number | null
  verification_tier: string | null
  is_monetized_badge: boolean | null
  boost_multiplier: number | null
}

interface CommentRow {
  id: string
  text: string | null
  likes: number | null
  created_at: string | null
  author?: ProfileRow | null
}

interface PollOptionRow { id: string; label: string; votes: number }
interface PollRow {
  id: string
  question: string
  options: PollOptionRow[]
  endsAt?: string
  ends_at?: string
}

interface PostRow {
  id: string
  author_id: string | null
  text: string | null
  image_url: string | null
  location: string | null
  category: string | null
  is_challenge_entry: boolean | null
  department_tag: string | null
  tags: string[] | null
  poll: PollRow | null
  reactions: Record<string, number> | null
  shares_count: number | null
  background_style: string | null
  audience: string | null
  is_anonymous: boolean | null
  created_at: string | null
  author?: ProfileRow | null
  comments?: CommentRow[] | null
}

interface EventRow {
  id: string
  title: string
  description: string | null
  starts_at: string | null
  location: string | null
  category: string | null
  host: string | null
  created_at: string | null
}

interface MemeRow {
  id: string
  caption: string | null
  emoji: string | null
  image_url: string | null
  tags: string[] | null
  reactions: Record<string, number> | null
  created_at: string | null
  author?: ProfileRow | null
}

interface ChallengeRow {
  id: string
  title: string
  theme: string | null
  description: string | null
  ends_at: string | null
  participants: number | null
  entries: number | null
  is_active: boolean | null
}

interface CourseRow {
  id: string
  code: string
  title: string | null
  faculty_id: string | null
  department: string | null
  level: string | null
  verified: boolean | null
}

interface MaterialRow {
  id: string
  title: string
  course_code: string
  department: string | null
  level: string | null
  type: string | null
  size: string | null
  downloads: number | null
  uploader_name: string | null
  verified: boolean | null
  file_url: string | null
  created_at: string | null
}

interface AnonymousRow {
  id: string
  anonymous_id: string | null
  text: string | null
  media_url: string | null
  media_type: string | null
  reactions: Record<string, number> | null
  flags: number | null
  hidden: boolean | null
  session_date: string | null
  created_at: string | null
}

interface MemoryRow {
  id: string
  title: string
  description: string | null
  emoji: string | null
  image_url: string | null
  category: string | null
  created_at: string | null
}

interface ReactionRow {
  target_type: string
  target_id: string
  reaction: string
}

// --- Mappers ----------------------------------------------------------------

/**
 * The anonymous official identity every admin is displayed as. Admins never
 * expose their real name, @handle or avatar to students — the UI renders only
 * the coral KOKO badge plus an "Official Admin" label.
 */
const KOKO_OFFICIAL: Omit<Author, 'id'> = {
  name: 'KOKO',
  handle: '@koko',
  avatarGradient: 'from-coral to-coral',
  department: '',
  level: '',
  isAdmin: true,
}

/** Trim, drop blanks and de-duplicate a stored skills array. */
function mapSkills(store: string[] | null | undefined): string[] {
  if (!Array.isArray(store)) return []
  const seen = new Set<string>()
  return store
    .filter((s): s is string => typeof s === 'string')
    .map((s) => s.trim())
    .filter((s) => {
      if (!s || seen.has(s)) return false
      seen.add(s)
      return true
    })
}

function toAuthor(row: ProfileRow | null | undefined, fallbackId = 'unknown'): Author {
  const id = row?.id ?? fallbackId
  if (row?.role === 'admin') return { ...KOKO_OFFICIAL, id }
  const name = row?.name?.trim() || 'KOKO Student'
  const skills = mapSkills(row?.skills)
  return {
    id,
    name,
    handle: `@${row?.username?.trim() || name.split(' ')[0].toLowerCase()}`,
    avatarUrl: row?.avatar_url ?? undefined,
    avatarGradient: gradientFor(id),
    department: row?.department ?? '',
    level: row?.level ?? '',
    nationality: row?.nationality ?? 'Nigeria',
    nationalityCode: row?.nationality_code ?? 'NG',
    university: row?.university ?? undefined,
    // Only surface skills when the student actually picked some, so the
    // "same-skill" discovery logic stays honest for empty profiles.
    ...(skills.length > 0 ? { skills } : {}),
    verificationStage: row?.verification_stage ?? 0,
    verificationTier: (row?.verification_tier ?? 'none') as VerificationTier,
    isMonetizedBadge: row?.is_monetized_badge ?? false,
    boostMultiplier: Number(row?.boost_multiplier ?? 1),
  }
}

export function toUser(row: ProfileRow): User {
  const isAdmin = row.role === 'admin'
  const name = isAdmin ? KOKO_OFFICIAL.name : row.name?.trim() || 'KOKO Student'
  const username = isAdmin
    ? 'koko'
    : row.username?.trim() || name.split(' ')[0].toLowerCase()
  return {
    id: row.id,
    name,
    username,
    handle: `@${username}`,
    email: row.email ?? '',
    faculty: row.faculty ?? '',
    department: isAdmin ? '' : row.department ?? '',
    level: isAdmin ? '' : row.level ?? '',
    nationality: isAdmin ? '' : row.nationality ?? 'Nigeria',
    nationalityCode: isAdmin ? '' : row.nationality_code ?? 'NG',
    university: isAdmin ? '' : row.university ?? '',
    skills: isAdmin ? [] : mapSkills(row.skills),
    avatarUrl: isAdmin ? undefined : row.avatar_url ?? undefined,
    avatarGradient: isAdmin ? KOKO_OFFICIAL.avatarGradient : gradientFor(row.id),
    coverUrl: isAdmin ? undefined : row.cover_url ?? undefined,
    bio: isAdmin ? '' : row.bio ?? '',
    favoriteQuote: isAdmin ? '' : row.favorite_quote ?? '',
    connectionTag: row.connection_tag ?? '',
    role: (isAdmin ? 'admin' : 'student') as Role,
    stampsCount: row.stamps_count ?? 0,
    challengeWins: row.challenge_wins ?? 0,
    joinedAt: row.created_at ?? new Date().toISOString(),
    settings: mergeUserSettings(
      DEFAULT_USER_SETTINGS,
      (row.user_settings ?? null) as DeepPartial<UserSettings> | null,
    ),
    verificationStage: isAdmin ? 0 : row.verification_stage ?? 0,
    verificationTier: (isAdmin ? 'none' : row.verification_tier ?? 'none') as VerificationTier,
    isMonetizedBadge: isAdmin ? false : row.is_monetized_badge ?? false,
    boostMultiplier: Number(row.boost_multiplier ?? 1),
  }
}

/** Merge a stored reaction-count map onto the full key set. */
function mapReactions(store: Record<string, number> | null): Record<ReactionType, number> {
  const out = { ...EMPTY_REACTIONS }
  if (store) {
    ;(Object.keys(out) as ReactionType[]).forEach((key) => {
      const value = store[key]
      if (typeof value === 'number') out[key] = value
    })
  }
  return out
}

function mapTeaReactions(store: Record<string, number> | null): Record<TeaReaction, number> {
  const out = { ...EMPTY_TEA_REACTIONS }
  if (store) {
    ;(Object.keys(out) as TeaReaction[]).forEach((key) => {
      const value = store[key]
      if (typeof value === 'number') out[key] = value
    })
  }
  return out
}

function mapComment(row: CommentRow): Comment {
  return {
    id: row.id,
    author: toAuthor(row.author),
    text: row.text ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
    likes: row.likes ?? 0,
  }
}

function mapPoll(row: PollRow | null, myVote: string | null): Poll | undefined {
  if (!row) return undefined
  return {
    id: row.id,
    question: row.question,
    options: (row.options ?? []).map((o) => ({
      id: o.id,
      label: o.label,
      votes: typeof o.votes === 'number' ? o.votes : 0,
    })),
    endsAt: row.endsAt ?? row.ends_at ?? new Date().toISOString(),
    myVote: myVote ?? null,
  }
}

const reactionKey = (type: string, id: string) => `${type}:${id}`

// --- Auth -------------------------------------------------------------------

export async function getSession() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session
}

export function onAuthChange(cb: (userId: string | null) => void): () => void {
  if (!supabase) return () => undefined
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session?.user?.id ?? null)
  })
  return () => data.subscription.unsubscribe()
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured yet.')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export interface SignUpInput {
  email: string
  password: string
  name: string
  faculty?: string
  department?: string
  level?: string
  /** Country of origin — "Nigeria" by default. */
  nationality?: string
  /** ISO-3166 alpha-2 code (e.g. "NG") for the flag badge. */
  nationalityCode?: string
  /** The student's university (nationwide network). */
  university?: string
  /** Preset + custom skill labels chosen on the sign-up form. */
  skills?: string[]
}

export interface SignUpResult {
  /** True when Supabase needs the student to confirm their email before signing in. */
  needsEmailConfirmation: boolean
}

export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  if (!supabase) throw new Error('Supabase is not configured yet.')
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        name: input.name,
        faculty: input.faculty,
        department: input.department,
        level: input.level,
        nationality: input.nationality,
        nationality_code: input.nationalityCode,
        university: input.university,
        skills: input.skills ?? [],
      },
    },
  })
  if (error) throw error
  // With email confirmation enabled Supabase returns no session until the
  // student clicks the link in their inbox — the caller should tell them so.
  return { needsEmailConfirmation: !data.session }
}

export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
}

// --- Profiles ---------------------------------------------------------------

export async function fetchProfile(userId: string): Promise<User | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error || !data) return null
  return toUser(data as ProfileRow)
}

export async function updateProfile(userId: string, patch: Partial<ProfileRow>) {
  if (!supabase) return
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

/** Persist the full Settings & Privacy tree to `profiles.user_settings`. */
export async function saveUserSettings(userId: string, settings: UserSettings) {
  if (!supabase) return
  const { error } = await supabase.from('profiles').update({ user_settings: settings }).eq('id', userId)
  if (error) throw error
}

/** Change the signed-in user's password via Supabase Auth. */
export async function changePassword(newPassword: string) {
  if (!supabase) return
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

// --- Posts ------------------------------------------------------------------

export interface NewPostInput {
  text: string
  imageUrl?: string
  location?: LocationTag
  category: CategoryTag
  poll?: { question: string; options: string[] } | null
  isChallengeEntry?: boolean
  departmentTag?: string
  /** Structured tags (Departments / Places / Communities) attached in the composer. */
  tags?: string[]
  /**
   * Profile ids of students @mentioned/tagged in the post. Not persisted on the
   * row itself — the store fans out a `notify_users` call for each one.
   */
  mentions?: string[]
  /** Facebook-style coloured/styled text card key (omit / `plain` for a normal post). */
  backgroundStyle?: string
  /** Who can see this post. Defaults to `public` in the database. */
  audience?: PostAudience
  /** When set, the post lands inside this group instead of the campus feed. */
  groupId?: string
  /**
   * "Campus Tea / Confession" mode. The real `author_id` is still stored (so
   * KOKO Admin can trace + moderate) but the feed hides the name/avatar and
   * shows "Anonymous Student" + university instead.
   */
  isAnonymous?: boolean
}

async function loadMyReactions(userId: string | null) {
  const map = new Map<string, string>()
  if (!supabase || !userId) return map
  const { data } = await supabase
    .from('reactions')
    .select('target_type,target_id,reaction')
    .eq('user_id', userId)
  asRows<ReactionRow>(data).forEach((r) => map.set(reactionKey(r.target_type, r.target_id), r.reaction))
  return map
}

/**
 * Load the Facebook-style Like data: a per-post like count plus the set of
 * posts the signed-in user has already liked (from `post_likes`).
 */
async function loadPostLikes(userId: string | null) {
  const counts = new Map<string, number>()
  const mine = new Set<string>()
  if (!supabase) return { counts, mine }
  const { data } = await supabase.from('post_likes').select('post_id,user_id').limit(5000)
  asRows<{ post_id: string; user_id: string }>(data).forEach((r) => {
    counts.set(r.post_id, (counts.get(r.post_id) ?? 0) + 1)
    if (userId && r.user_id === userId) mine.add(r.post_id)
  })
  return { counts, mine }
}

function mapPostRow(
  row: PostRow,
  votes: Map<string, string>,
  reactions: Map<string, string>,
  likes: Map<string, number>,
  myLikes: Set<string>,
): Post {
  return {
    id: row.id,
    author: toAuthor(row.author, row.author_id ?? undefined),
    text: row.text ?? '',
    imageUrl: row.image_url ?? undefined,
    location: (row.location as LocationTag | null) ?? undefined,
    category: (row.category as CategoryTag | null) ?? 'General',
    poll: mapPoll(row.poll, votes.get(row.id) ?? null),
    reactions: mapReactions(row.reactions),
    myReaction: (reactions.get(reactionKey('post', row.id)) as ReactionType | undefined) ?? null,
    likes: likes.get(row.id) ?? 0,
    myLike: myLikes.has(row.id),
    shares: row.shares_count ?? 0,
    comments: asRows<CommentRow>(row.comments)
      .map(mapComment)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    createdAt: row.created_at ?? new Date().toISOString(),
    isChallengeEntry: row.is_challenge_entry ?? false,
    departmentTag: row.department_tag ?? undefined,
    tags: row.tags ?? [],
    backgroundStyle: row.background_style ?? undefined,
    audience: (row.audience as PostAudience | null) ?? 'public',
    isAnonymous: row.is_anonymous ?? false,
  }
}

export async function loadPosts(userId: string | null): Promise<Post[]> {
  if (!supabase) return []
  const [postsRes, votesRes, reactions, likeData] = await Promise.all([
    supabase
      .from('posts')
      .select('*, author:profiles(*), comments(*, author:profiles(*))')
      .is('group_id', null)
      .order('created_at', { ascending: false })
      .limit(100),
    userId
      ? supabase.from('poll_votes').select('post_id,option_id').eq('user_id', userId)
      : Promise.resolve({ data: [] as { post_id: string; option_id: string }[] }),
    loadMyReactions(userId),
    loadPostLikes(userId),
  ])
  if (postsRes.error) return []
  const votes = new Map<string, string>()
  asRows<{ post_id: string; option_id: string }>(votesRes.data).forEach((v) => votes.set(v.post_id, v.option_id))

  return asRows<PostRow>(postsRes.data).map((row) =>
    mapPostRow(row, votes, reactions, likeData.counts, likeData.mine),
  )
}

/** Toggle the signed-in user's Facebook-style Like on a post. */
export async function togglePostLike(postId: string, userId: string, liked: boolean) {
  if (!supabase) return
  if (liked) {
    const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: userId })
    // 23505 = duplicate key — already liked, which is fine.
    if (error && error.code !== '23505') throw error
  } else {
    const { error } = await supabase
      .from('post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId)
    if (error) throw error
  }
}

/** Increment a post's share counter server-side and return the new total. */
export async function sharePost(postId: string): Promise<number> {
  if (!supabase) return 0
  const { data, error } = await supabase.rpc('increment_share', { p_post_id: postId })
  if (error) throw error
  return typeof data === 'number' ? data : 0
}

export async function createPost(userId: string, input: NewPostInput) {
  if (!supabase) return null
  const poll: PollRow | null = input.poll
    ? {
        id: crypto.randomUUID(),
        question: input.poll.question,
        options: input.poll.options.map((label) => ({ id: crypto.randomUUID(), label, votes: 0 })),
        endsAt: new Date(new Date().setHours(23, 59, 59, 0)).toISOString(),
      }
    : null
  const { data, error } = await supabase
    .from('posts')
    .insert({
      author_id: userId,
      text: input.text,
      image_url: input.imageUrl ?? null,
      location: input.location ?? null,
      category: input.category,
      is_challenge_entry: input.isChallengeEntry ?? false,
      department_tag: input.departmentTag ?? null,
      tags: input.tags ?? [],
      background_style: input.backgroundStyle && input.backgroundStyle !== 'plain' ? input.backgroundStyle : null,
      audience: input.audience ?? 'public',
      group_id: input.groupId ?? null,
      is_anonymous: input.isAnonymous ?? false,
      poll,
      reactions: EMPTY_REACTIONS,
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

export async function deletePost(postId: string) {
  if (!supabase) return
  const { error } = await supabase.from('posts').delete().eq('id', postId)
  if (error) throw error
}

export async function addComment(postId: string, userId: string, text: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('comments')
    .insert({ post_id: postId, author_id: userId, text })
  if (error) throw error
}

/** Toggle (or switch) the current user's reaction on a post / meme / anon drop. */
export async function toggleReaction(
  targetType: 'post' | 'meme' | 'anonymous',
  targetId: string,
  reaction: ReactionType | TeaReaction,
) {
  if (!supabase) return
  const { error } = await supabase.rpc('toggle_reaction', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_reaction: reaction,
  })
  if (error) throw error
}

export async function votePoll(postId: string, optionId: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('vote_poll', { p_post_id: postId, p_option_id: optionId })
  if (error) throw error
}

// --- Events -----------------------------------------------------------------

export async function loadEvents(userId: string | null): Promise<CampusEvent[]> {
  if (!supabase) return []
  const [eventsRes, rsvpsRes] = await Promise.all([
    supabase.from('events').select('*').order('starts_at', { ascending: true }).limit(100),
    supabase.from('event_rsvps').select('event_id,user_id'),
  ])
  if (eventsRes.error) return []
  const counts = new Map<string, number>()
  const mine = new Set<string>()
  asRows<{ event_id: string; user_id: string }>(rsvpsRes.data).forEach((r) => {
    counts.set(r.event_id, (counts.get(r.event_id) ?? 0) + 1)
    if (userId && r.user_id === userId) mine.add(r.event_id)
  })
  return asRows<EventRow>(eventsRes.data).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    startsAt: row.starts_at ?? new Date().toISOString(),
    location: row.location ?? '',
    category: (row.category as CampusEvent['category']) ?? 'Academic',
    host: row.host ?? '',
    isRegistered: mine.has(row.id),
    attendees: counts.get(row.id) ?? 0,
  }))
}

export interface NewEventInput {
  title: string
  description: string
  startsAt: string
  location: string
  category: CampusEvent['category']
  host: string
}

export async function createEvent(userId: string, input: NewEventInput) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('events')
    .insert({
      title: input.title,
      description: input.description,
      starts_at: input.startsAt,
      location: input.location,
      category: input.category,
      host: input.host,
      created_by: userId,
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

export async function toggleEventRsvp(eventId: string, userId: string, registered: boolean) {
  if (!supabase) return
  if (registered) {
    const { error } = await supabase
      .from('event_rsvps')
      .delete()
      .eq('event_id', eventId)
      .eq('user_id', userId)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('event_rsvps')
      .insert({ event_id: eventId, user_id: userId })
    if (error) throw error
  }
}

export async function deleteEvent(eventId: string) {
  if (!supabase) return
  const { error } = await supabase.from('events').delete().eq('id', eventId)
  if (error) throw error
}

// --- Memes ------------------------------------------------------------------

export async function loadMemes(userId: string | null): Promise<Meme[]> {
  if (!supabase) return []
  const [memesRes, reactions] = await Promise.all([
    supabase
      .from('memes')
      .select('*, author:profiles(*)')
      .order('created_at', { ascending: false })
      .limit(100),
    loadMyReactions(userId),
  ])
  if (memesRes.error) return []
  return asRows<MemeRow>(memesRes.data).map((row) => ({
    id: row.id,
    author: toAuthor(row.author),
    caption: row.caption ?? '',
    emoji: row.emoji ?? '😂',
    imageUrl: row.image_url ?? undefined,
    tags: row.tags ?? [],
    reactions: mapReactions(row.reactions),
    myReaction: (reactions.get(reactionKey('meme', row.id)) as ReactionType | undefined) ?? null,
    createdAt: row.created_at ?? new Date().toISOString(),
  }))
}

export interface NewMemeInput {
  caption: string
  emoji: string
  imageUrl?: string
  tags: string[]
}

export async function createMeme(userId: string, input: NewMemeInput) {
  if (!supabase) return null
  const { error } = await supabase.from('memes').insert({
    author_id: userId,
    caption: input.caption,
    emoji: input.emoji,
    image_url: input.imageUrl ?? null,
    tags: input.tags,
    reactions: EMPTY_REACTIONS,
  })
  if (error) throw error
}

export async function deleteMeme(memeId: string) {
  if (!supabase) return
  const { error } = await supabase.from('memes').delete().eq('id', memeId)
  if (error) throw error
}

// --- Challenges -------------------------------------------------------------

export async function loadActiveChallenge(): Promise<Challenge | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('challenges')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error || !data) return null
  const row = data as ChallengeRow
  return {
    id: row.id,
    title: row.title,
    theme: row.theme ?? '',
    description: row.description ?? '',
    endsAt: row.ends_at ?? new Date().toISOString(),
    participants: row.participants ?? 0,
    entries: row.entries ?? 0,
    isActive: row.is_active ?? true,
  }
}

export async function loadPastChallenges(): Promise<Challenge[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('challenges')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) return []
  return asRows<ChallengeRow>(data).map((row) => ({
    id: row.id,
    title: row.title,
    theme: row.theme ?? '',
    description: row.description ?? '',
    endsAt: row.ends_at ?? new Date().toISOString(),
    participants: row.participants ?? 0,
    entries: row.entries ?? 0,
    isActive: row.is_active ?? false,
  }))
}

/** Create or update the single active Daily Challenge (admin only). */
export async function saveActiveChallenge(
  userId: string,
  input: { title: string; theme: string; description: string },
) {
  if (!supabase) return
  // Retire any currently-active challenge, then insert the new one.
  await supabase.from('challenges').update({ is_active: false }).eq('is_active', true)
  const { error } = await supabase.from('challenges').insert({
    title: input.title,
    theme: input.theme,
    description: input.description,
    ends_at: new Date(new Date().setHours(23, 59, 59, 0)).toISOString(),
    is_active: true,
    created_by: userId,
  })
  if (error) throw error
}

// --- Study Vault ------------------------------------------------------------

export async function loadCourses(): Promise<Course[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('courses').select('*').order('code', { ascending: true })
  if (error) return []
  return asRows<CourseRow>(data).map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title ?? '',
    facultyId: row.faculty_id ?? '',
    department: row.department ?? '',
    level: row.level ?? '',
    verified: row.verified ?? false,
  }))
}

export async function loadMaterials(userId: string | null): Promise<StudyResource[]> {
  if (!supabase) return []
  const [materialsRes, savedRes] = await Promise.all([
    supabase
      .from('study_materials')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    userId
      ? supabase.from('saved_materials').select('material_id').eq('user_id', userId)
      : Promise.resolve({ data: [] as { material_id: string }[] }),
  ])
  if (materialsRes.error) return []
  const saved = new Set(asRows<{ material_id: string }>(savedRes.data).map((s) => s.material_id))
  return asRows<MaterialRow>(materialsRes.data).map((row) => ({
    id: row.id,
    title: row.title,
    course: row.course_code,
    department: row.department ?? '',
    level: row.level ?? '',
    type: (row.type as StudyResource['type']) ?? 'PDF',
    size: row.size ?? '',
    downloads: row.downloads ?? 0,
    uploadedBy: row.uploader_name ?? 'KOKO Student',
    createdAt: row.created_at ?? new Date().toISOString(),
    verified: row.verified ?? false,
    fileUrl: row.file_url ?? undefined,
    saved: saved.has(row.id),
  }))
}

export interface NewCourseInput {
  code: string
  title: string
  facultyId: string
  department: string
  level: string
}

export async function createCourse(userId: string, input: NewCourseInput) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('courses')
    .insert({
      code: input.code,
      title: input.title,
      faculty_id: input.facultyId,
      department: input.department,
      level: input.level,
      verified: false,
      created_by: userId,
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

export interface NewMaterialInput {
  title: string
  course: string
  department: string
  level: string
  type: StudyResource['type']
  size: string
  fileUrl?: string
  uploaderName: string
}

export async function createMaterial(userId: string, input: NewMaterialInput) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('study_materials')
    .insert({
      title: input.title,
      course_code: input.course,
      department: input.department,
      level: input.level,
      type: input.type,
      size: input.size,
      uploader_id: userId,
      uploader_name: input.uploaderName,
      verified: false,
      file_url: input.fileUrl ?? null,
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

export async function verifyCourse(courseId: string) {
  if (!supabase) return
  const { error } = await supabase.from('courses').update({ verified: true }).eq('id', courseId)
  if (error) throw error
}

export async function updateCourse(courseId: string, patch: { code: string; title: string }) {
  if (!supabase) return
  const { error } = await supabase.from('courses').update(patch).eq('id', courseId)
  if (error) throw error
}

export async function deleteCourse(courseId: string) {
  if (!supabase) return
  const { error } = await supabase.from('courses').delete().eq('id', courseId)
  if (error) throw error
}

export async function verifyMaterial(materialId: string) {
  if (!supabase) return
  const { error } = await supabase.from('study_materials').update({ verified: true }).eq('id', materialId)
  if (error) throw error
}

export async function updateMaterial(
  materialId: string,
  patch: { title: string; course: string; type: StudyResource['type'] },
) {
  if (!supabase) return
  const { error } = await supabase
    .from('study_materials')
    .update({ title: patch.title, course_code: patch.course, type: patch.type })
    .eq('id', materialId)
  if (error) throw error
}

export async function deleteMaterial(materialId: string) {
  if (!supabase) return
  const { error } = await supabase.from('study_materials').delete().eq('id', materialId)
  if (error) throw error
}

export async function toggleSavedMaterial(userId: string, materialId: string, saved: boolean) {
  if (!supabase) return
  if (saved) {
    const { error } = await supabase
      .from('saved_materials')
      .delete()
      .eq('user_id', userId)
      .eq('material_id', materialId)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('saved_materials')
      .insert({ user_id: userId, material_id: materialId })
    if (error) throw error
  }
}

// --- Friday Night Tea Room (anonymous drops) --------------------------------

export async function loadAnonymousPosts(): Promise<AnonymousPost[]> {
  if (!supabase) return []
  const [postsRes, reactions] = await Promise.all([
    supabase
      .from('anonymous_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    loadMyReactions(null),
  ])
  if (postsRes.error) return []
  return asRows<AnonymousRow>(postsRes.data).map((row) => ({
    id: row.id,
    anonymousId: row.anonymous_id ?? 'Anonymous Student',
    text: row.text ?? '',
    mediaUrl: row.media_url ?? undefined,
    mediaType: (row.media_type as 'image' | 'video' | null) ?? null,
    reactions: mapTeaReactions(row.reactions),
    myReaction: (reactions.get(reactionKey('anonymous', row.id)) as TeaReaction | undefined) ?? null,
    flags: row.flags ?? 0,
    hidden: row.hidden ?? false,
    createdAt: row.created_at ?? new Date().toISOString(),
    sessionDate: row.session_date ?? new Date().toISOString().slice(0, 10),
  }))
}

export interface NewAnonymousInput {
  text: string
  mediaUrl?: string
  mediaType: 'image' | 'video' | null
  sessionDate: string
}

export async function createAnonymousPost(input: NewAnonymousInput) {
  if (!supabase) return null
  // Identity is intentionally NOT written — only a generated anonymous handle.
  const anonymousId = `Anonymous Student #${Math.floor(100 + Math.random() * 900)}`
  const { error } = await supabase.from('anonymous_posts').insert({
    anonymous_id: anonymousId,
    text: input.text,
    media_url: input.mediaUrl ?? null,
    media_type: input.mediaType,
    reactions: EMPTY_TEA_REACTIONS,
    session_date: input.sessionDate,
  })
  if (error) throw error
}

export async function flagAnonymousPost(postId: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('flag_anonymous_post', { p_post_id: postId })
  if (error) throw error
}

export async function deleteAnonymousPost(postId: string) {
  if (!supabase) return
  const { error } = await supabase.from('anonymous_posts').delete().eq('id', postId)
  if (error) throw error
}

// --- Profile cloud archive --------------------------------------------------

export async function loadMemories(userId: string): Promise<MemoryItem[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('user_memories')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return []
  return asRows<MemoryRow>(data).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    emoji: row.emoji ?? '📦',
    imageUrl: row.image_url ?? undefined,
    category: (row.category as MemoryItem['category']) ?? 'Upload',
    createdAt: row.created_at ?? new Date().toISOString(),
  }))
}

export interface NewMemoryInput {
  title: string
  description: string
  emoji: string
  imageUrl?: string
  category: MemoryItem['category']
}

export async function createMemory(userId: string, input: NewMemoryInput) {
  if (!supabase) return
  const { error } = await supabase.from('user_memories').insert({
    user_id: userId,
    title: input.title,
    description: input.description,
    emoji: input.emoji,
    image_url: input.imageUrl ?? null,
    category: input.category,
  })
  if (error) throw error
}

export async function deleteMemory(memoryId: string) {
  if (!supabase) return
  const { error } = await supabase.from('user_memories').delete().eq('id', memoryId)
  if (error) throw error
}

// --- Notifications ----------------------------------------------------------

interface NotificationRow {
  id: string
  user_id: string
  actor_id: string | null
  type: string | null
  title: string | null
  body: string | null
  link: string | null
  is_read: boolean | null
  created_at: string | null
  actor?: ProfileRow | null
}

export async function loadNotifications(userId: string): Promise<AppNotification[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('notifications')
    .select('*, actor:profiles(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) return []
  return asRows<NotificationRow>(data).map((row) => ({
    id: row.id,
    title: row.title || 'Notification',
    body: row.body ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
    read: row.is_read ?? false,
    type: (row.type as AppNotification['type']) ?? 'system',
    link: row.link ?? undefined,
    actor: row.actor ? toAuthor(row.actor, row.actor_id ?? undefined) : undefined,
  }))
}

export async function markNotificationRead(notificationId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
  if (error) throw error
}

export async function markAllNotificationsRead(userId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
  if (error) throw error
}

// --- Synthetic / scheduled alert read state ---------------------------------
// Friday Night Tea Room, "Daily Challenge is live" and comment reminders are
// derived (not real `notifications` rows), so their read/dismissed state is
// persisted per user in `notification_reads`.

export async function loadReadAlertIds(userId: string): Promise<string[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('notification_reads')
    .select('alert_id')
    .eq('user_id', userId)
  if (error) return []
  return asRows<{ alert_id: string }>(data).map((r) => r.alert_id)
}

export async function markAlertsRead(userId: string, alertIds: string[]) {
  if (!supabase || alertIds.length === 0) return
  const rows = Array.from(new Set(alertIds)).map((alert_id) => ({ user_id: userId, alert_id }))
  const { error } = await supabase.from('notification_reads').upsert(rows, { onConflict: 'user_id,alert_id' })
  if (error) throw error
}

/** Notify the students @mentioned/tagged in a freshly created post. */
export async function notifyTaggedUsers(
  userIds: string[],
  title: string,
  body: string,
  link: string,
) {
  if (!supabase || userIds.length === 0) return
  const { error } = await supabase.rpc('notify_users', {
    p_user_ids: userIds,
    p_title: title,
    p_body: body,
    p_link: link,
  })
  if (error) throw error
}

// --- Friendships ------------------------------------------------------------

interface FriendshipRow {
  id: string
  requester_id: string
  addressee_id: string
  status: string | null
  created_at: string | null
  requester?: ProfileRow | null
  addressee?: ProfileRow | null
}

function toFriendship(row: FriendshipRow, userId: string): Friendship {
  const outgoing = row.requester_id === userId
  const otherRow = outgoing ? row.addressee : row.requester
  const otherId = outgoing ? row.addressee_id : row.requester_id
  return {
    id: row.id,
    requesterId: row.requester_id,
    addresseeId: row.addressee_id,
    status: (row.status as FriendStatus) ?? 'pending',
    other: toAuthor(otherRow, otherId),
    outgoing,
    createdAt: row.created_at ?? new Date().toISOString(),
  }
}

/** Search student profiles by name / username / department / university. */
export async function searchStudents(
  query: string,
  excludeId?: string,
  limit = 20,
): Promise<Author[]> {
  if (!supabase) return []
  const q = query.trim()
  let request = supabase.from('profiles').select('*').neq('role', 'admin').limit(limit)
  if (excludeId) request = request.neq('id', excludeId)
  if (q)
    request = request.or(
      `name.ilike.%${q}%,username.ilike.%${q}%,department.ilike.%${q}%,university.ilike.%${q}%`,
    )
  const { data, error } = await request
  if (error) return []
  // Verified creators float to the top (Black Tier above Blue, then the rest).
  return asRows<ProfileRow>(data)
    .map((row) => toAuthor(row))
    .sort((a, b) => (b.verificationStage ?? 0) - (a.verificationStage ?? 0))
}

/** Options for the pan-African "Discover Students" directory. */
export interface DiscoverStudentsOptions {
  /** Restrict to one exact university (the "My University" campus scope). */
  university?: string
  /** Restrict to one country of origin (the "My Country" scope). */
  nationality?: string
  /** Restrict to students who have this exact skill (skill discovery). */
  skill?: string
  /** Free-text match over name / username / department / university. */
  query?: string
  excludeId?: string
  limit?: number
}

/**
 * Discover students across Africa — optionally narrowed to one university
 * (campus scope) and/or one country of origin. Used by the Friends scope toggle
 * and the "tap a skill to find peers" flow.
 */
export async function discoverStudents(opts: DiscoverStudentsOptions = {}): Promise<Author[]> {
  if (!supabase) return []
  const { university, nationality, skill, query, excludeId, limit = 40 } = opts
  let request = supabase.from('profiles').select('*').neq('role', 'admin').limit(limit)
  if (excludeId) request = request.neq('id', excludeId)
  if (university) request = request.eq('university', university)
  if (nationality) request = request.eq('nationality', nationality)
  if (skill) request = request.contains('skills', [skill])
  const q = query?.trim()
  if (q)
    request = request.or(
      `name.ilike.%${q}%,username.ilike.%${q}%,department.ilike.%${q}%,university.ilike.%${q}%`,
    )
  const { data, error } = await request
  if (error) return []
  // Verified creators float to the top (Black Tier above Blue, then the rest).
  return asRows<ProfileRow>(data)
    .map((row) => toAuthor(row))
    .sort((a, b) => (b.verificationStage ?? 0) - (a.verificationStage ?? 0))
}

/** The official KOKO Admin account (first admin profile), for the "Message Admin" shortcut. */
export async function loadAdminProfile(): Promise<Author | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'admin')
    .limit(1)
    .maybeSingle()
  if (error || !data) return null
  return toAuthor(data as ProfileRow)
}

export async function loadFriendships(userId: string): Promise<Friendship[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('friendships')
    .select('*, requester:profiles!requester_id(*), addressee:profiles!addressee_id(*)')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('created_at', { ascending: false })
  if (error) return []
  return asRows<FriendshipRow>(data).map((row) => toFriendship(row, userId))
}

export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('friendships')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' })
  if (error) throw error
}

export async function respondToFriendRequest(
  friendshipId: string,
  status: Exclude<FriendStatus, 'pending'>,
) {
  if (!supabase) return
  const { error } = await supabase
    .from('friendships')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', friendshipId)
  if (error) throw error
}

export async function removeFriendship(friendshipId: string) {
  if (!supabase) return
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId)
  if (error) throw error
}

// --- Direct messaging -------------------------------------------------------

interface MessageRow {
  id: string
  conversation_id: string
  sender_id: string | null
  body: string | null
  read_at: string | null
  created_at: string | null
}

interface ConversationRow {
  id: string
  participants: string[] | null
  last_message_at: string | null
  created_at: string | null
  messages?: MessageRow[] | null
}

function mapMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id ?? '',
    body: row.body ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
    read: !!row.read_at,
  }
}

async function authorsByIds(ids: string[]): Promise<Map<string, Author>> {
  const map = new Map<string, Author>()
  if (!supabase || ids.length === 0) return map
  const { data } = await supabase.from('profiles').select('*').in('id', ids)
  asRows<ProfileRow>(data).forEach((row) => map.set(row.id, toAuthor(row)))
  return map
}

export async function loadConversations(userId: string): Promise<Conversation[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('conversations')
    .select('*, messages(id,sender_id,body,read_at,created_at,conversation_id)')
    .contains('participants', [userId])
    .order('last_message_at', { ascending: false })
    .limit(50)
  if (error) return []
  const rows = asRows<ConversationRow>(data)
  const otherIds = Array.from(
    new Set(
      rows
        .map((r) => (r.participants ?? []).find((p) => p !== userId))
        .filter((v): v is string => !!v),
    ),
  )
  const profiles = await authorsByIds(otherIds)
  return rows.map((row) => {
    const otherId = (row.participants ?? []).find((p) => p !== userId) ?? ''
    const msgs = asRows<MessageRow>(row.messages).sort(
      (a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime(),
    )
    const last = msgs[msgs.length - 1]
    return {
      id: row.id,
      participants: row.participants ?? [],
      other: profiles.get(otherId) ?? toAuthor(null, otherId),
      lastBody: last?.body ?? '',
      lastMessageAt: row.last_message_at ?? last?.created_at ?? new Date().toISOString(),
      unread: msgs.filter((m) => m.sender_id !== userId && !m.read_at).length,
    }
  })
}

export async function loadMessages(conversationId: string): Promise<ChatMessage[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) return []
  return asRows<MessageRow>(data).map(mapMessage)
}

/** Open the existing 1:1 thread with `otherId`, or create one. */
export async function startConversation(userId: string, otherId: string): Promise<string | null> {
  if (!supabase) return null
  const existing = await supabase
    .from('conversations')
    .select('id')
    .contains('participants', [userId, otherId])
    .maybeSingle()
  if (!existing.error && existing.data) return (existing.data as { id: string }).id
  const { data, error } = await supabase
    .from('conversations')
    .insert({ participants: [userId, otherId] })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body })
  if (error) throw error
  await supabase
    .from('conversations')
    .update({ last_message_at: new Date().toISOString() })
    .eq('id', conversationId)
}

export async function markConversationRead(conversationId: string, userId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .neq('sender_id', userId)
    .is('read_at', null)
  if (error) throw error
}

// --- Groups -----------------------------------------------------------------

interface GroupRow {
  id: string
  name: string
  description: string | null
  category: string | null
  cover_url: string | null
  privacy: string | null
  created_by: string | null
  created_at: string | null
  creator?: ProfileRow | null
}

interface GroupMemberRow {
  group_id: string
  user_id: string
  role: string | null
  status: string | null
  created_at: string | null
  user?: ProfileRow | null
}

export interface NewGroupInput {
  name: string
  description?: string
  category?: string
  coverUrl?: string
  privacy: 'public' | 'private'
}

export async function loadGroups(userId: string | null): Promise<Group[]> {
  if (!supabase) return []
  const [groupsRes, membersRes] = await Promise.all([
    supabase
      .from('groups')
      .select('*, creator:profiles!created_by(*)')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('group_members').select('group_id,user_id,role,status').limit(4000),
  ])
  if (groupsRes.error) return []
  const members = asRows<GroupMemberRow>(membersRes.data)
  const counts = new Map<string, number>()
  const mine = new Map<string, GroupMemberRow>()
  members.forEach((m) => {
    if (m.status === 'active' || m.status === 'accepted') {
      counts.set(m.group_id, (counts.get(m.group_id) ?? 0) + 1)
    }
    if (userId && m.user_id === userId) mine.set(m.group_id, m)
  })
  return asRows<GroupRow>(groupsRes.data).map((row) => {
    const my = mine.get(row.id)
    return {
      id: row.id,
      name: row.name,
      description: row.description ?? '',
      category: row.category ?? 'General',
      coverUrl: row.cover_url ?? undefined,
      privacy: row.privacy === 'private' ? 'private' : 'public',
      createdBy: row.created_by ?? '',
      creator: toAuthor(row.creator, row.created_by ?? undefined),
      createdAt: row.created_at ?? new Date().toISOString(),
      memberCount: counts.get(row.id) ?? 0,
      myMembership: my ? ((my.status as GroupMemberStatus) ?? 'active') : null,
      myRole: my ? ((my.role === 'owner' ? 'owner' : 'member') as GroupMemberRole) : null,
    }
  })
}

export async function createGroup(userId: string, input: NewGroupInput): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('groups')
    .insert({
      name: input.name,
      description: input.description ?? '',
      category: input.category ?? 'General',
      cover_url: input.coverUrl ?? null,
      privacy: input.privacy,
      created_by: userId,
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  const groupId = (data as { id: string } | null)?.id ?? null
  if (groupId) {
    const { error: memberError } = await supabase
      .from('group_members')
      .insert({ group_id: groupId, user_id: userId, role: 'owner', status: 'active' })
    if (memberError) throw memberError
  }
  return groupId
}

/** Join a public group (active immediately) or request a private one (pending). */
export async function joinGroup(userId: string, groupId: string, privacy: 'public' | 'private') {
  if (!supabase) return
  const { error } = await supabase.from('group_members').insert({
    group_id: groupId,
    user_id: userId,
    role: 'member',
    status: privacy === 'private' ? 'pending' : 'active',
  })
  if (error) throw error
}

export async function leaveGroup(userId: string, groupId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function approveGroupMember(groupId: string, userId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('group_members')
    .update({ status: 'active' })
    .eq('group_id', groupId)
    .eq('user_id', userId)
  if (error) throw error
}

export async function deleteGroup(groupId: string) {
  if (!supabase) return
  const { error } = await supabase.from('groups').delete().eq('id', groupId)
  if (error) throw error
}

export async function loadGroupMembers(groupId: string): Promise<GroupMember[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('group_members')
    .select('*, user:profiles!user_id(*)')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true })
  if (error) return []
  return asRows<GroupMemberRow>(data).map((row) => ({
    groupId: row.group_id,
    user: toAuthor(row.user, row.user_id),
    role: (row.role === 'owner' ? 'owner' : 'member') as GroupMemberRole,
    status: (row.status as GroupMemberStatus) ?? 'active',
    createdAt: row.created_at ?? new Date().toISOString(),
  }))
}

/** The group owner/admin invites a specific student (invite-only groups). */
export async function inviteToGroup(groupId: string, userId: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('group_members')
    .insert({ group_id: groupId, user_id: userId, role: 'member', status: 'invited' })
  // 23505 = already a member / already invited — treat as a no-op.
  if (error && error.code !== '23505') throw error
}

/** The invited student accepts (status → accepted) or declines (row removed). */
export async function respondToGroupInvite(groupId: string, userId: string, accept: boolean) {
  if (!supabase) return
  if (accept) {
    const { error } = await supabase
      .from('group_members')
      .update({ status: 'accepted' })
      .eq('group_id', groupId)
      .eq('user_id', userId)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .eq('status', 'invited')
    if (error) throw error
  }
}

export async function loadGroupPosts(groupId: string, userId: string | null): Promise<Post[]> {
  if (!supabase) return []
  const [postsRes, votesRes, reactions, likeData] = await Promise.all([
    supabase
      .from('posts')
      .select('*, author:profiles(*), comments(*, author:profiles(*))')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
      .limit(60),
    userId
      ? supabase.from('poll_votes').select('post_id,option_id').eq('user_id', userId)
      : Promise.resolve({ data: [] as { post_id: string; option_id: string }[] }),
    loadMyReactions(userId),
    loadPostLikes(userId),
  ])
  if (postsRes.error) return []
  const votes = new Map<string, string>()
  asRows<{ post_id: string; option_id: string }>(votesRes.data).forEach((v) => votes.set(v.post_id, v.option_id))
  return asRows<PostRow>(postsRes.data).map((row) =>
    mapPostRow(row, votes, reactions, likeData.counts, likeData.mine),
  )
}

// --- Marketplace ------------------------------------------------------------

interface ListingRow {
  id: string
  seller_id: string | null
  shop_name: string | null
  title: string
  category: string | null
  price: number | string | null
  price_note: string | null
  description: string | null
  location_hint: string | null
  images: string[] | null
  is_available: boolean | null
  approval_status: string | null
  rejection_reason: string | null
  created_at: string | null
  seller?: ProfileRow | null
}

export interface NewListingInput {
  shopName?: string
  title: string
  category: MarketplaceCategory
  price?: number | null
  priceNote?: string
  description?: string
  locationHint?: string
  images?: string[]
}

export interface ListingFilters {
  category?: MarketplaceCategory | 'All'
  search?: string
  availableOnly?: boolean
}

function mapListing(row: ListingRow): MarketplaceListing {
  const raw = row.price
  return {
    id: row.id,
    sellerId: row.seller_id ?? '',
    seller: toAuthor(row.seller, row.seller_id ?? undefined),
    shopName: row.shop_name ?? '',
    title: row.title,
    category: (row.category as MarketplaceCategory | null) ?? 'Services',
    price: raw === null || raw === undefined || raw === '' ? null : Number(raw),
    priceNote: row.price_note ?? '',
    description: row.description ?? '',
    locationHint: row.location_hint ?? '',
    images: row.images ?? [],
    isAvailable: row.is_available ?? true,
    approvalStatus: (row.approval_status as MarketplaceListing['approvalStatus']) ?? 'pending',
    rejectionReason: row.rejection_reason ?? undefined,
    createdAt: row.created_at ?? new Date().toISOString(),
  }
}

export async function loadListings(filters: ListingFilters = {}): Promise<MarketplaceListing[]> {
  if (!supabase) return []
  let request = supabase
    .from('marketplace_listings')
    .select('*, seller:profiles!seller_id(*)')
    .order('created_at', { ascending: false })
    .limit(120)
  if (filters.category && filters.category !== 'All') request = request.eq('category', filters.category)
  if (filters.availableOnly) request = request.eq('is_available', true)
  const q = filters.search?.trim()
  if (q) request = request.or(`title.ilike.%${q}%,shop_name.ilike.%${q}%,description.ilike.%${q}%`)
  const { data, error } = await request
  if (error) return []
  // Verified vendors (Black Tier above Blue) rank above unverified sellers.
  return asRows<ListingRow>(data)
    .map(mapListing)
    .sort((a, b) => (b.seller.verificationStage ?? 0) - (a.seller.verificationStage ?? 0))
}

export async function createListing(userId: string, input: NewListingInput): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('marketplace_listings')
    .insert({
      seller_id: userId,
      shop_name: input.shopName ?? '',
      title: input.title,
      category: input.category,
      price: input.price ?? null,
      price_note: input.priceNote ?? '',
      description: input.description ?? '',
      location_hint: input.locationHint ?? '',
      images: input.images ?? [],
      // New listings always enter the admin approval queue first.
      approval_status: 'pending',
    })
    .select('id')
    .maybeSingle()
  if (error) throw error
  return (data as { id: string } | null)?.id ?? null
}

/** Approve or reject a listing (admin only — enforced by RLS + a DB trigger). */
export async function setListingApproval(
  id: string,
  status: ListingApprovalStatus,
  reason?: string,
) {
  if (!supabase) return
  const { error } = await supabase
    .from('marketplace_listings')
    .update({ approval_status: status, rejection_reason: status === 'rejected' ? (reason ?? '') : null })
    .eq('id', id)
  if (error) throw error
}

export async function updateListing(id: string, patch: Partial<NewListingInput>) {
  if (!supabase) return
  const row: Record<string, unknown> = {}
  if (patch.shopName !== undefined) row.shop_name = patch.shopName
  if (patch.title !== undefined) row.title = patch.title
  if (patch.category !== undefined) row.category = patch.category
  if (patch.price !== undefined) row.price = patch.price
  if (patch.priceNote !== undefined) row.price_note = patch.priceNote
  if (patch.description !== undefined) row.description = patch.description
  if (patch.locationHint !== undefined) row.location_hint = patch.locationHint
  if (patch.images !== undefined) row.images = patch.images
  const { error } = await supabase.from('marketplace_listings').update(row).eq('id', id)
  if (error) throw error
}

export async function setListingAvailability(id: string, isAvailable: boolean) {
  if (!supabase) return
  const { error } = await supabase
    .from('marketplace_listings')
    .update({ is_available: isAvailable })
    .eq('id', id)
  if (error) throw error
}

export async function deleteListing(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('marketplace_listings').delete().eq('id', id)
  if (error) throw error
}

// --- Daily Challenge & Luck -------------------------------------------------

interface LuckRow {
  id: string
  user_id: string | null
  note: string | null
  is_winner: boolean | null
  created_at: string | null
  user?: ProfileRow | null
}

export async function loadLuckEntries(): Promise<LuckEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('luck_entries')
    .select('*, user:profiles(*)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return []
  return asRows<LuckRow>(data).map((row) => ({
    id: row.id,
    userId: row.user_id ?? '',
    user: toAuthor(row.user, row.user_id ?? undefined),
    note: row.note ?? '',
    isWinner: row.is_winner ?? false,
    createdAt: row.created_at ?? new Date().toISOString(),
  }))
}

export async function enterLuckDraw(userId: string, note = '') {
  if (!supabase) return
  const { error } = await supabase.from('luck_entries').insert({ user_id: userId, note })
  if (error) throw error
}

/** Crown a winner (admin only): clears any previous winner first. */
export async function spinLuckWinner(entryId: string) {
  if (!supabase) return
  await supabase.from('luck_entries').update({ is_winner: false }).eq('is_winner', true)
  const { error } = await supabase.from('luck_entries').update({ is_winner: true }).eq('id', entryId)
  if (error) throw error
}

export async function deleteLuckEntry(entryId: string) {
  if (!supabase) return
  const { error } = await supabase.from('luck_entries').delete().eq('id', entryId)
  if (error) throw error
}

// --- App settings (global switches, e.g. the Friday portal lock) -------------

export const FRIDAY_PORTAL_KEY = 'friday_portal_open'

export async function loadAppSetting(key: string): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (error || !data) return null
  return (data as { value: string | null }).value
}

export async function setAppSetting(key: string, value: string) {
  if (!supabase) return
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() })
  if (error) throw error
}

// --- Structured post tags (admin-managed catalogue) --------------------------

export const POST_TAGS_KEY = 'post_tags'

/** Read the admin-managed Departments / Places / Communities tag catalogue. */
export async function loadTagCatalogue(): Promise<TagCatalogue> {
  if (!supabase) return DEFAULT_TAG_CATALOGUE
  const raw = await loadAppSetting(POST_TAGS_KEY)
  if (!raw) return DEFAULT_TAG_CATALOGUE
  try {
    const parsed = JSON.parse(raw) as Partial<TagCatalogue>
    return {
      department: parsed.department ?? DEFAULT_TAG_CATALOGUE.department,
      location: parsed.location ?? DEFAULT_TAG_CATALOGUE.location,
      community: parsed.community ?? DEFAULT_TAG_CATALOGUE.community,
    }
  } catch {
    return DEFAULT_TAG_CATALOGUE
  }
}

/** Persist the tag catalogue (admin only, enforced by RLS). */
export async function saveTagCatalogue(catalogue: TagCatalogue) {
  if (!supabase) return
  await setAppSetting(POST_TAGS_KEY, JSON.stringify(catalogue))
}

// --- Branding (live app name, tagline & logo, controlled by the Admin) ------

const BRANDING_KEYS = {
  appName: 'app_name',
  tagline: 'app_tagline',
  logoUrl: 'logo_url',
  adminBio: 'admin_bio',
} as const

/** Read the live app branding, falling back to the built-in defaults. */
export async function loadBranding(): Promise<AppBranding> {
  if (!supabase) return DEFAULT_BRANDING
  const { data, error } = await supabase
    .from('app_settings')
    .select('key,value')
    .in('key', Object.values(BRANDING_KEYS))
  if (error || !data) return DEFAULT_BRANDING
  const map = new Map<string, string>()
  asRows<{ key: string; value: string | null }>(data).forEach((row) => {
    if (row.value !== null) map.set(row.key, row.value)
  })
  return {
    appName: map.get(BRANDING_KEYS.appName)?.trim() || DEFAULT_BRANDING.appName,
    tagline: map.get(BRANDING_KEYS.tagline)?.trim() || DEFAULT_BRANDING.tagline,
    logoUrl: map.get(BRANDING_KEYS.logoUrl) ?? DEFAULT_BRANDING.logoUrl,
    adminBio: map.get(BRANDING_KEYS.adminBio) ?? DEFAULT_BRANDING.adminBio,
  }
}

/** Persist one or more branding fields (admin only, enforced by RLS). */
export async function saveBranding(patch: Partial<AppBranding>) {
  if (!supabase) return
  const stamp = new Date().toISOString()
  const rows: { key: string; value: string; updated_at: string }[] = []
  if (patch.appName !== undefined) rows.push({ key: BRANDING_KEYS.appName, value: patch.appName, updated_at: stamp })
  if (patch.tagline !== undefined) rows.push({ key: BRANDING_KEYS.tagline, value: patch.tagline, updated_at: stamp })
  if (patch.logoUrl !== undefined) rows.push({ key: BRANDING_KEYS.logoUrl, value: patch.logoUrl, updated_at: stamp })
  if (patch.adminBio !== undefined) rows.push({ key: BRANDING_KEYS.adminBio, value: patch.adminBio, updated_at: stamp })
  if (rows.length === 0) return
  const { error } = await supabase.from('app_settings').upsert(rows)
  if (error) throw error
}

// --- 10-stage verification badges (prices, milestones & the request queue) ---

export const VERIFICATION_CONFIG_KEY = 'verification_config'

/** Read the admin-managed verification config (Blue/Black prices + milestones). */
export async function loadVerificationConfig(): Promise<VerificationConfig> {
  if (!supabase) return DEFAULT_VERIFICATION_CONFIG
  const raw = await loadAppSetting(VERIFICATION_CONFIG_KEY)
  if (!raw) return DEFAULT_VERIFICATION_CONFIG
  try {
    const parsed = JSON.parse(raw) as DeepPartial<VerificationConfig>
    return mergeVerificationConfig(DEFAULT_VERIFICATION_CONFIG, parsed)
  } catch {
    return DEFAULT_VERIFICATION_CONFIG
  }
}

/** Persist the verification config (admin only, enforced by RLS). */
export async function saveVerificationConfig(config: VerificationConfig) {
  if (!supabase) return
  await setAppSetting(VERIFICATION_CONFIG_KEY, JSON.stringify(config))
}

interface VerificationRequestRow {
  id: string
  user_id: string
  requested_stage: number | null
  tier_type: string | null
  qualification_path: string | null
  payment_reference: string | null
  payment_amount: number | null
  payment_proof_url: string | null
  metrics_snapshot: unknown
  status: string | null
  admin_note: string | null
  granted_stage: number | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string | null
  author?: ProfileRow | null
}

function mapVerificationRequest(row: VerificationRequestRow): VerificationRequest {
  return {
    id: row.id,
    userId: row.user_id,
    requestedStage: row.requested_stage ?? 1,
    tierType: (row.tier_type as 'blue' | 'black') ?? 'blue',
    qualificationPath: (row.qualification_path as VerificationPath) ?? 'earned_consistency',
    paymentReference: row.payment_reference ?? '',
    paymentAmount: row.payment_amount ?? null,
    paymentProofUrl: row.payment_proof_url ?? '',
    metricsSnapshot: (row.metrics_snapshot ?? {}) as VerificationMetrics,
    status: (row.status as VerificationRequestStatus) ?? 'pending',
    adminNote: row.admin_note ?? '',
    grantedStage: row.granted_stage ?? null,
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ?? null,
    createdAt: row.created_at ?? new Date().toISOString(),
    ...(row.author ? { author: toAuthor(row.author, row.user_id) } : {}),
  }
}

/** What `submitVerificationRequest` accepts (a student's badge-upgrade request). */
export interface NewVerificationRequestInput {
  userId: string
  requestedStage: number
  tierType: 'blue' | 'black'
  qualificationPath: VerificationPath
  paymentReference?: string
  paymentAmount?: number | null
  paymentProofUrl?: string
  metricsSnapshot: VerificationMetrics
}

/**
 * Queue a badge-upgrade request for Admin review. This never grants the badge —
 * the row lands as `pending` in the Admin Verification Queue.
 */
export async function submitVerificationRequest(input: NewVerificationRequestInput) {
  if (!supabase) return
  const { error } = await supabase.from('verification_requests').insert({
    user_id: input.userId,
    requested_stage: input.requestedStage,
    tier_type: input.tierType,
    qualification_path: input.qualificationPath,
    payment_reference: input.paymentReference ?? '',
    payment_amount: input.paymentAmount ?? null,
    payment_proof_url: input.paymentProofUrl ?? '',
    metrics_snapshot: input.metricsSnapshot,
    status: 'pending',
  })
  if (error) throw error
}

/** The signed-in student's own badge-upgrade requests (newest first). */
export async function loadMyVerificationRequests(userId: string): Promise<VerificationRequest[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('verification_requests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) return []
  return asRows<VerificationRequestRow>(data).map(mapVerificationRequest)
}

/** Every verification request with the student joined (admin view). */
export async function loadVerificationQueue(): Promise<VerificationRequest[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('verification_requests')
    .select('*, author:profiles!user_id(*)')
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) return []
  return asRows<VerificationRequestRow>(data).map(mapVerificationRequest)
}

/** Approve or reject a queued request (admin only; notifies the student). */
export async function reviewVerificationRequest(
  requestId: string,
  status: 'approved' | 'rejected',
  stage: number,
  note: string,
) {
  if (!supabase) return
  const { error } = await supabase.rpc('admin_review_verification_request', {
    p_request_id: requestId,
    p_status: status,
    p_stage: stage,
    p_note: note,
  })
  if (error) throw error
}

/** Assign, upgrade, downgrade or revoke a student's badge stage (admin only). */
export async function adminSetVerification(userId: string, stage: number, note: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('admin_set_verification', {
    p_user_id: userId,
    p_stage: stage,
    p_note: note,
  })
  if (error) throw error
}

/** Live eligibility metrics for a student (drives the request form + admin queue). */
export async function getVerificationMetrics(userId: string): Promise<VerificationMetrics> {
  const empty: VerificationMetrics = { posts: 0, comments: 0, likes: 0, friends: 0, strikes: 0, accountDays: 0 }
  if (!supabase) return empty
  const [postsRes, commentsRes, profileRes, friendsRes] = await Promise.all([
    supabase.from('posts').select('id').eq('author_id', userId).limit(5000),
    supabase.from('comments').select('id', { count: 'exact', head: true }).eq('author_id', userId),
    supabase.from('profiles').select('strikes_count, created_at').eq('id', userId).maybeSingle(),
    supabase
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
  ])
  const postIds = asRows<{ id: string }>(postsRes.data).map((r) => r.id)
  let likes = 0
  if (postIds.length > 0) {
    const { count } = await supabase
      .from('post_likes')
      .select('id', { count: 'exact', head: true })
      .in('post_id', postIds)
    likes = count ?? 0
  }
  const profile = (profileRes.data ?? null) as { strikes_count: number | null; created_at: string | null } | null
  const createdAt = profile?.created_at
  const accountDays = createdAt ? Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000) : 0
  return {
    posts: postIds.length,
    comments: commentsRes.count ?? 0,
    likes,
    friends: asRows<{ requester_id: string }>(friendsRes.data).length,
    strikes: profile?.strikes_count ?? 0,
    accountDays,
  }
}

// --- Stories (24h drops — power the coral story ring) -----------------------

interface StoryRow {
  id: string
  author_id: string | null
  media_url: string | null
  media_type: string | null
  caption: string | null
  expires_at: string | null
  created_at: string | null
  author?: ProfileRow | null
}

function mapStory(row: StoryRow, userId: string | null): Story {
  return {
    id: row.id,
    author: toAuthor(row.author, row.author_id ?? undefined),
    mediaUrl: row.media_url ?? undefined,
    mediaType: (row.media_type as 'image' | 'video' | null) ?? 'image',
    caption: row.caption ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
    expiresAt: row.expires_at ?? new Date(Date.now() + 86_400_000).toISOString(),
    mine: !!userId && row.author_id === userId,
  }
}

/** Load all live (non-expired) stories, grouped per author for the viewer. */
export async function loadStories(userId: string | null): Promise<StoryGroup[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('stories')
    .select('*, author:profiles!author_id(*)')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) return []
  const groups = new Map<string, StoryGroup>()
  asRows<StoryRow>(data).forEach((row) => {
    const story = mapStory(row, userId)
    const existing = groups.get(story.author.id)
    if (existing) existing.stories.push(story)
    else groups.set(story.author.id, { author: story.author, stories: [story], unseen: !story.mine })
  })
  return Array.from(groups.values())
}

export async function createStory(
  userId: string,
  input: { mediaUrl: string; mediaType: 'image' | 'video'; caption?: string },
) {
  if (!supabase) return
  const { error } = await supabase.from('stories').insert({
    author_id: userId,
    media_url: input.mediaUrl,
    media_type: input.mediaType,
    caption: input.caption ?? '',
  })
  if (error) throw error
}

export async function deleteStory(storyId: string) {
  if (!supabase) return
  const { error } = await supabase.from('stories').delete().eq('id', storyId)
  if (error) throw error
}

// --- Admin: user directory, activity metrics & strikes ----------------------

export async function loadTotalUsers(): Promise<number> {
  if (!supabase) return 0
  const { count, error } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
  if (error) return 0
  return count ?? 0
}

/** Every student account with live post/comment/like/friend/strike counts. */
export async function loadUserDirectory(): Promise<DirectoryUser[]> {
  if (!supabase) return []
  const [profilesRes, postsRes, commentsRes, likesRes, friendsRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
    supabase.from('posts').select('id, author_id').limit(5000),
    supabase.from('comments').select('author_id').limit(5000),
    supabase.from('post_likes').select('post_id').limit(20000),
    supabase.from('friendships').select('requester_id, addressee_id').eq('status', 'accepted').limit(20000),
  ])
  if (profilesRes.error) return []
  const postAuthor = new Map<string, string>()
  const posts = new Map<string, number>()
  asRows<{ id: string; author_id: string | null }>(postsRes.data).forEach((r) => {
    if (!r.author_id) return
    postAuthor.set(r.id, r.author_id)
    posts.set(r.author_id, (posts.get(r.author_id) ?? 0) + 1)
  })
  const comments = new Map<string, number>()
  asRows<{ author_id: string | null }>(commentsRes.data).forEach((r) => {
    if (r.author_id) comments.set(r.author_id, (comments.get(r.author_id) ?? 0) + 1)
  })
  const likes = new Map<string, number>()
  asRows<{ post_id: string | null }>(likesRes.data).forEach((r) => {
    const author = r.post_id ? postAuthor.get(r.post_id) : undefined
    if (author) likes.set(author, (likes.get(author) ?? 0) + 1)
  })
  const friends = new Map<string, number>()
  asRows<{ requester_id: string | null; addressee_id: string | null }>(friendsRes.data).forEach((r) => {
    if (r.requester_id) friends.set(r.requester_id, (friends.get(r.requester_id) ?? 0) + 1)
    if (r.addressee_id) friends.set(r.addressee_id, (friends.get(r.addressee_id) ?? 0) + 1)
  })
  return asRows<ProfileRow>(profilesRes.data)
    .filter((row) => row.role !== 'admin')
    .map((row) => ({
      id: row.id,
      author: toAuthor(row),
      email: row.email ?? '',
      faculty: row.faculty ?? '',
      department: row.department ?? '',
      level: row.level ?? '',
      nationality: row.nationality ?? 'Nigeria',
      nationalityCode: row.nationality_code ?? 'NG',
      university: row.university ?? undefined,
      skills: mapSkills(row.skills),
      avatarUrl: row.avatar_url ?? undefined,
      coverUrl: row.cover_url ?? undefined,
      joinedAt: row.created_at ?? new Date().toISOString(),
      postsCount: posts.get(row.id) ?? 0,
      commentsCount: comments.get(row.id) ?? 0,
      likesCount: likes.get(row.id) ?? 0,
      friendsCount: friends.get(row.id) ?? 0,
      strikesCount: row.strikes_count ?? 0,
      verificationStage: row.verification_stage ?? 0,
      verificationTier: (row.verification_tier ?? 'none') as VerificationTier,
      isMonetizedBadge: row.is_monetized_badge ?? false,
      boostMultiplier: Number(row.boost_multiplier ?? 1),
    }))
}

interface StrikeRow {
  id: string
  user_id: string
  admin_id: string | null
  reason: string | null
  created_at: string | null
}

export async function loadStrikesLog(userId: string): Promise<StrikeLogEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('strikes_log')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) return []
  return asRows<StrikeRow>(data).map((row) => ({
    id: row.id,
    userId: row.user_id,
    adminId: row.admin_id,
    reason: row.reason ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
  }))
}

/** Add a community-guideline strike (increments `profiles.strikes_count`). */
export async function addStrike(userId: string, reason: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('add_strike', { p_user_id: userId, p_reason: reason })
  if (error) throw error
}

/** Remove a strike by its log id (decrements `profiles.strikes_count`). */
export async function removeStrike(strikeId: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('remove_strike', { p_strike_id: strikeId })
  if (error) throw error
}

// --- Storage ----------------------------------------------------------------

/** Best-effort removal of a Storage file given its public URL. */
export async function removeStorageFileByUrl(bucket: string, publicUrl?: string | null) {
  if (!supabase || !publicUrl) return
  const marker = `/storage/v1/object/public/${bucket}/`
  const index = publicUrl.indexOf(marker)
  if (index === -1) return
  const path = publicUrl.slice(index + marker.length)
  try {
    await supabase.storage.from(bucket).remove([path])
  } catch {
    /* File may already be gone — safe to ignore. */
  }
}

// --- Realtime ---------------------------------------------------------------

/**
 * Subscribe to INSERT/UPDATE/DELETE changes on the given public tables.
 * `onChange` fires (debounced by callers) so the store can refetch.
 * Returns an unsubscribe function.
 */
export function subscribeToTables(tables: string[], onChange: () => void): () => void {
  if (!supabase) return () => undefined
  const channel = supabase.channel(`koko-realtime-${tables.join('-')}`)
  tables.forEach((table) => {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
  })
  channel.subscribe()
  return () => {
    void supabase?.removeChannel(channel)
  }
}
