// ---------------------------------------------------------------------------
// KOKO — application store (React Context)
// ---------------------------------------------------------------------------
// Single source of truth for the whole app. It owns:
//   • Supabase Auth session + the signed-in user's `profiles` row (incl. role)
//   • Live Postgres collections (posts, events, memes, vault, Friday, archive)
//   • Realtime refresh + all mutation actions
//
// With no Supabase credentials connected the store simply resolves to `ready`
// with empty collections, so every tab renders a warm empty state (no dummy
// data anywhere). Writes require a session and open the auth modal otherwise.
// ---------------------------------------------------------------------------

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { supabaseStatus } from '../lib/supabase'
import {
  DEFAULT_BRANDING,
  DEFAULT_TAG_CATALOGUE,
  DEFAULT_USER_SETTINGS,
  DEFAULT_VERIFICATION_CONFIG,
  fridayRoom,
  mergeUserSettings,
} from '../lib/appConfig'
import type { DeepPartial, VerificationConfig } from '../lib/appConfig'
import * as db from '../lib/db'
import {
  createPost as dbCreatePost,
  type NewPostInput,
} from '../lib/db'
import { fridaySessionDates, getFridayRoomStatus } from '../lib/time'
import { isGroupMember } from '../types'
import type {
  AnonymousPost,
  AppBranding,
  AppNotification,
  Author,
  CampusEvent,
  Challenge,
  ChatMessage,
  Conversation,
  Course,
  DirectoryUser,
  DiscoveryFilters,
  Friendship,
  Group,
  ListingApprovalStatus,
  LuckEntry,
  MarketplaceListing,
  Meme,
  MemoryItem,
  Post,
  ReactionType,
  StoryGroup,
  StrikeLogEntry,
  StudyResource,
  TagCatalogue,
  TeaReaction,
  User,
  UserSettings,
  VerificationMetrics,
  VerificationRequest,
} from '../types'

/** What `addResource` accepts (a new Study Vault upload). */
export interface NewResourceInput {
  title: string
  course: string
  department: string
  level: string
  type: StudyResource['type']
  size?: string
  fileUrl?: string
}

/** What `addCourse` accepts (a new, student-submitted course folder). */
export interface NewCourseInput {
  code: string
  title: string
  facultyId: string
  department: string
  level: string
}

interface AppContextValue {
  /** Supabase connection status (configured flag + any missing env keys). */
  supabase: typeof supabaseStatus
  /** True once the initial session + profile load has resolved. */
  ready: boolean
  /** True while a collection refresh is in flight. */
  loading: boolean
  /** The signed-in user's profile, or null when signed out. */
  user: User | null
  /** Convenience flag: `user?.role === 'admin'`. */
  isAdmin: boolean

  // Auth
  authOpen: boolean
  openAuth: () => void
  closeAuth: () => void
  /** Returns true when signed in; otherwise opens the auth modal. */
  requireAuth: () => boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: {
    email: string
    password: string
    name: string
    faculty?: string
    department?: string
    level?: string
    nationality?: string
    nationalityCode?: string
    university?: string
    skills?: string[]
  }) => Promise<{ needsEmailConfirmation: boolean }>
  signOut: () => Promise<void>

  // Content
  posts: Post[]
  challenge: Challenge | null
  pastChallenges: Challenge[]
  events: CampusEvent[]
  memes: Meme[]
  resources: StudyResource[]
  courses: Course[]
  memories: MemoryItem[]
  notifications: AppNotification[]
  room: typeof fridayRoom
  anonymousPosts: AnonymousPost[]
  unreadNotifications: number

  // Feed
  addPost: (input: NewPostInput) => Promise<void>
  reactToPost: (postId: string, reaction: ReactionType) => Promise<void>
  /** Toggle the Facebook-style Like on a post. */
  togglePostLike: (postId: string) => Promise<void>
  /** Increment a post's share count (server-side) and return the new total. */
  sharePost: (postId: string) => Promise<number>
  votePoll: (postId: string, optionId: string) => Promise<void>
  addComment: (postId: string, text: string) => Promise<void>
  deletePost: (postId: string) => Promise<void>

  // Branding (live app name / tagline / logo, admin controlled)
  branding: AppBranding
  /** Persist a branding patch (admin only). */
  saveBranding: (patch: Partial<AppBranding>) => Promise<void>

  // Stories (24h drops → the coral story ring)
  stories: StoryGroup[]
  /** Create a 24h story for the signed-in user. */
  addStory: (input: { mediaUrl: string; mediaType: 'image' | 'video'; caption?: string }) => Promise<void>
  deleteStory: (storyId: string) => Promise<void>
  /** Author id whose story is open in the full-screen viewer, or null. */
  activeStoryAuthorId: string | null
  /** Open (or close) the full-screen 24h story viewer for an author. */
  openStory: (authorId: string | null) => void

  // Profile — Facebook-style cover photo & picture
  /** Persist the signed-in user's avatar, cover photo and nationwide identity. */
  updateMyProfile: (patch: {
    name?: string
    avatarUrl?: string
    coverUrl?: string
    bio?: string
    favoriteQuote?: string
    nationality?: string
    nationalityCode?: string
    university?: string
    department?: string
    skills?: string[]
  }) => Promise<void>

  // Settings & Privacy (persisted in `profiles.user_settings`)
  /** The signed-in user's full Settings & Privacy tree (defaults filled in). */
  settings: UserSettings
  /** Deep-merge + persist a Settings & Privacy patch for the signed-in user. */
  saveSettings: (patch: DeepPartial<UserSettings>) => Promise<void>
  /** Change the signed-in user's password via Supabase Auth. */
  changePassword: (password: string) => Promise<void>

  // Admin — user management & analytics
  /** Every student account with live post/comment/strike counts. */
  userDirectory: DirectoryUser[]
  /** Live total registered user count. */
  totalUsers: number
  /** Reload the directory + totals on demand. */
  refreshDirectory: () => Promise<void>
  /** Load a single student's community-guideline strikes log (admin). */
  loadStrikes: (userId: string) => Promise<StrikeLogEntry[]>
  /** Add a strike with a reason (admin only). */
  addStrike: (userId: string, reason: string) => Promise<void>
  /** Remove a strike by its log id (admin only). */
  removeStrike: (strikeId: string) => Promise<void>

  // Deep-link focus (used by new-user alerts to jump to a student)
  focusUserId: string | null
  focusUser: (id: string | null) => void

  // Nationwide discovery — seeded by tapping a skill badge on any profile.
  discovery: DiscoveryFilters
  openDiscovery: (filters: DiscoveryFilters) => void

  // Memes
  reactToMeme: (memeId: string, reaction: ReactionType) => Promise<void>
  addMeme: (input: { caption: string; emoji: string; imageUrl?: string; tags: string[] }) => Promise<void>
  deleteMeme: (memeId: string) => Promise<void>

  // Events
  toggleEventRegistration: (eventId: string) => Promise<void>
  addEvent: (input: Omit<db.NewEventInput, never>) => Promise<void>
  deleteEvent: (eventId: string) => Promise<void>

  // Study Vault
  toggleResourceSaved: (resourceId: string) => Promise<void>
  addResource: (input: NewResourceInput) => Promise<void>
  addCourse: (input: NewCourseInput) => Promise<void>
  // Study Vault — admin moderation
  verifyCourse: (courseId: string) => Promise<void>
  updateCourse: (courseId: string, patch: { code: string; title: string }) => Promise<void>
  deleteCourse: (courseId: string) => Promise<void>
  verifyResource: (resourceId: string) => Promise<void>
  updateResource: (
    resourceId: string,
    patch: { title: string; course: string; type: StudyResource['type'] },
  ) => Promise<void>
  deleteResource: (resourceId: string) => Promise<void>

  // Archive
  addMemory: (input: Omit<MemoryItem, 'id' | 'createdAt'>) => Promise<void>
  deleteMemory: (memoryId: string) => Promise<void>

  // Friday Night Tea Room (anonymous drops)
  addAnonymousPost: (input: {
    text: string
    mediaUrl?: string
    mediaType: 'image' | 'video' | null
    sessionDate: string
  }) => Promise<void>
  reactToAnonymousPost: (postId: string, reaction: TeaReaction) => Promise<void>
  flagAnonymousPost: (postId: string) => Promise<void>
  deleteAnonymousPost: (postId: string) => Promise<void>

  /** Create/update the single active Daily Challenge (admin only). */
  saveChallenge: (input: { title: string; theme: string; description: string }) => Promise<void>

  // Notifications
  markNotificationsRead: () => Promise<void>
  markAllNotificationsRead: () => Promise<void>
  markNotificationRead: (id: string) => Promise<void>
  /** Unread @koko mention notifications (drives the admin toast + bell badge). */
  unreadMentions: AppNotification[]

  // Friends
  friendships: Friendship[]
  /** Accepted friendships. */
  friends: Friendship[]
  /** Friend requests waiting for the signed-in user to accept/decline. */
  incomingRequests: Friendship[]
  /** Friend requests the signed-in user has sent that are still pending. */
  outgoingRequests: Friendship[]
  searchStudents: (query: string) => Promise<Author[]>
  /** Nationwide discovery — filter by university (campus scope) and/or skill. */
  discoverStudents: (opts?: {
    university?: string
    nationality?: string
    skill?: string
    query?: string
    limit?: number
  }) => Promise<Author[]>
  sendFriendRequest: (addresseeId: string) => Promise<void>
  respondToFriendRequest: (friendshipId: string, status: 'accepted' | 'declined') => Promise<void>
  removeFriendship: (friendshipId: string) => Promise<void>

  // Direct messaging
  conversations: Conversation[]
  messages: ChatMessage[]
  activeConversationId: string | null
  /** Open (or start) the 1:1 thread with another profile id. */
  openConversation: (otherId: string) => Promise<void>
  closeConversation: () => void
  sendMessage: (body: string) => Promise<void>
  unreadMessages: number
  /** The marketplace listing a freshly opened vendor chat references, or null. */
  dmContext: string | null
  /** Open a DM with a Marketplace vendor, tagged with the listing title. */
  openVendorChat: (otherId: string, listingTitle: string) => Promise<void>

  // Daily Challenge & Luck
  luckEntries: LuckEntry[]
  enterLuck: (note?: string) => Promise<void>
  /** Crown a winner (admin only). */
  spinLuckWinner: (entryId: string) => Promise<void>
  deleteLuckEntry: (entryId: string) => Promise<void>

  // Groups
  groups: Group[]
  /** The groups the signed-in user belongs to (active membership). */
  myGroups: Group[]
  /** The group currently open in the Groups tab, or null. */
  activeGroupId: string | null
  /** Posts inside the currently open group. */
  groupPosts: Post[]
  openGroup: (groupId: string) => Promise<void>
  closeGroup: () => void
  createGroup: (input: db.NewGroupInput) => Promise<void>
  joinGroup: (groupId: string, privacy: 'public' | 'private') => Promise<void>
  leaveGroup: (groupId: string) => Promise<void>
  /** Post inside a group (author = signed-in user). */
  addGroupPost: (groupId: string, input: { text: string; imageUrl?: string }) => Promise<void>
  /** Delete a group (owner or KOKO admin). */
  deleteGroup: (groupId: string) => Promise<void>
  /** Approve a pending request to join a private group (owner or admin). */
  approveGroupMember: (groupId: string, userId: string) => Promise<void>
  /** Invite a specific student to a private group (owner or admin). */
  inviteToGroup: (groupId: string, userId: string) => Promise<void>
  /** Accept or decline an invitation to join a group (invited student). */
  respondToGroupInvite: (groupId: string, accept: boolean) => Promise<void>

  // Marketplace
  listings: MarketplaceListing[]
  addListing: (input: db.NewListingInput) => Promise<void>
  updateListing: (id: string, patch: Partial<db.NewListingInput>) => Promise<void>
  setListingAvailability: (id: string, isAvailable: boolean) => Promise<void>
  /** Approve or reject a listing (admin only). */
  setListingApproval: (id: string, status: ListingApprovalStatus, reason?: string) => Promise<void>
  deleteListing: (id: string) => Promise<void>

  // Verification badges (10-stage Blue / Black tiers, reviewed by Admin)
  /** Live Blue/Black pricing + the 10-stage milestones (admin-editable). */
  verificationConfig: VerificationConfig
  /** The signed-in student's own badge-upgrade requests (newest first). */
  myVerificationRequests: VerificationRequest[]
  /** Every verification request, with the student joined (admin queue). */
  verificationQueue: VerificationRequest[]
  /** Live eligibility metrics for the signed-in user (drives the request form). */
  myVerificationMetrics: VerificationMetrics | null
  /** Reload the user's own requests + metrics (or the admin queue when admin). */
  refreshVerification: () => Promise<void>
  /** Live metrics for any student (admin queue inspection). */
  loadVerificationMetrics: (userId: string) => Promise<VerificationMetrics>
  /** Submit a badge-upgrade request. Never auto-grants — queues for Admin. */
  submitVerification: (input: db.NewVerificationRequestInput) => Promise<void>
  /** Persist the Blue/Black pricing + milestones (admin only). */
  saveVerificationConfig: (config: VerificationConfig) => Promise<void>
  /** Approve or reject a queued request (admin only; notifies the student). */
  reviewVerification: (
    requestId: string,
    status: 'approved' | 'rejected',
    stage: number,
    note: string,
  ) => Promise<void>
  /** Assign, upgrade, downgrade or revoke a student's badge stage (admin only). */
  setUserVerification: (userId: string, stage: number, note: string) => Promise<void>

  // Structured tags (Departments / Places / Communities, admin managed)
  tagCatalogue: TagCatalogue
  /** Persist the whole tag catalogue (admin only). */
  saveTagCatalogue: (catalogue: TagCatalogue) => Promise<void>

  // Friday Night portal lock (admin only)
  fridayPortalOpen: boolean
  setFridayPortalOpen: (open: boolean) => Promise<void>

  // Deep-link focus (used by the @koko toast to jump to a post)
  focusPostId: string | null
  focusPost: (id: string | null) => void

  /** The official KOKO Admin account, for the "Message Admin" shortcut. */
  adminAccount: Author | null
}

const AppContext = createContext<AppContextValue | null>(null)

/**
 * Derived (non-DB) notifications — comment reminders, the Daily Challenge and
 * the Friday Night Tea Room — are prefixed so they can be told apart from real
 * `notifications` uuids. Their per-user read state lives in `notification_reads`.
 */
const ALERT_PREFIXES = ['comment-', 'challenge-', 'friday-']
const isSyntheticAlertId = (id: string) => ALERT_PREFIXES.some((p) => id.startsWith(p))

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabaseStatus.configured)
  const [loading, setLoading] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [authOpen, setAuthOpen] = useState(false)

  const [posts, setPosts] = useState<Post[]>([])
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [pastChallenges, setPastChallenges] = useState<Challenge[]>([])
  const [events, setEvents] = useState<CampusEvent[]>([])
  const [memes, setMemes] = useState<Meme[]>([])
  const [resources, setResources] = useState<StudyResource[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [memories, setMemories] = useState<MemoryItem[]>([])
  const [anonymousPosts, setAnonymousPosts] = useState<AnonymousPost[]>([])
  const [notificationsReadAt, setNotificationsReadAt] = useState('')
  const [readAlertIds, setReadAlertIds] = useState<string[]>([])
  const [dbNotifications, setDbNotifications] = useState<AppNotification[]>([])
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [dmContext, setDmContext] = useState<string | null>(null)
  const [luckEntries, setLuckEntries] = useState<LuckEntry[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [groupPosts, setGroupPosts] = useState<Post[]>([])
  const [listings, setListings] = useState<MarketplaceListing[]>([])
  const [fridayPortalOpen, setFridayPortalOpenState] = useState(false)
  const [focusPostId, setFocusPostId] = useState<string | null>(null)
  const [adminAccount, setAdminAccount] = useState<Author | null>(null)
  const [branding, setBranding] = useState<AppBranding>(DEFAULT_BRANDING)
  const [tagCatalogue, setTagCatalogue] = useState<TagCatalogue>(DEFAULT_TAG_CATALOGUE)
  const [stories, setStories] = useState<StoryGroup[]>([])
  const [activeStoryAuthorId, setActiveStoryAuthorId] = useState<string | null>(null)
  const [userDirectory, setUserDirectory] = useState<DirectoryUser[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [focusUserId, setFocusUserId] = useState<string | null>(null)
  const [discovery, setDiscovery] = useState<DiscoveryFilters>({})
  const [verificationConfig, setVerificationConfigState] = useState<VerificationConfig>(DEFAULT_VERIFICATION_CONFIG)
  const [myVerificationRequests, setMyVerificationRequests] = useState<VerificationRequest[]>([])
  const [verificationQueue, setVerificationQueue] = useState<VerificationRequest[]>([])
  const [myVerificationMetrics, setMyVerificationMetrics] = useState<VerificationMetrics | null>(null)

  // The current user id, kept in a ref so action callbacks stay referentially
  // stable while still reading the freshest value.
  const userIdRef = useRef<string | null>(null)
  userIdRef.current = user?.id ?? null
  const activeConversationIdRef = useRef<string | null>(null)
  activeConversationIdRef.current = activeConversationId
  const activeGroupIdRef = useRef<string | null>(null)
  activeGroupIdRef.current = activeGroupId

  /** Reset every collection (used on sign-out / when unconfigured). */
  const clearAll = useCallback(() => {
    setPosts([])
    setChallenge(null)
    setPastChallenges([])
    setEvents([])
    setMemes([])
    setResources([])
    setCourses([])
    setMemories([])
    setAnonymousPosts([])
    setDbNotifications([])
    setReadAlertIds([])
    setFriendships([])
    setConversations([])
    setMessages([])
    setActiveConversationId(null)
    setDmContext(null)
    setLuckEntries([])
    setGroups([])
    setActiveGroupId(null)
    setGroupPosts([])
    setListings([])
    setFridayPortalOpenState(false)
    setFocusPostId(null)
    setAdminAccount(null)
    setStories([])
    setActiveStoryAuthorId(null)
    setUserDirectory([])
    setTotalUsers(0)
    setFocusUserId(null)
    setMyVerificationRequests([])
    setVerificationQueue([])
    setMyVerificationMetrics(null)
  }, [])

  /** Load the whole app state for a given user (or clear it when null). */
  const loadAll = useCallback(
    async (uid: string | null) => {
      // Branding + the tag catalogue are app-level (shown on the login screen
      // and shared by everyone) so they always load.
      const [brand, tags, vconfig] = await Promise.all([
        db.loadBranding(),
        db.loadTagCatalogue(),
        db.loadVerificationConfig(),
      ])
      setBranding(brand)
      setTagCatalogue(tags)
      setVerificationConfigState(vconfig)
      if (!uid || !db.isLive()) {
        setUser(null)
        clearAll()
        return
      }
      setLoading(true)
      try {
        const profile = await db.fetchProfile(uid)
        const isAdminUser = profile?.role === 'admin'
        const [p, e, m, r, c, mem, anon, ch, past, fr, conv, notif, luck, portal, admin, grp, lst, storyList, total, dir, alertReads, myReqs, myMetrics, queue] =
          await Promise.all([
            db.loadPosts(uid),
            db.loadEvents(uid),
            db.loadMemes(uid),
            db.loadMaterials(uid),
            db.loadCourses(),
            db.loadMemories(uid),
            db.loadAnonymousPosts(),
            db.loadActiveChallenge(),
            db.loadPastChallenges(),
            db.loadFriendships(uid),
            db.loadConversations(uid),
            db.loadNotifications(uid),
            db.loadLuckEntries(),
            db.loadAppSetting(db.FRIDAY_PORTAL_KEY),
            db.loadAdminProfile(),
            db.loadGroups(uid),
            db.loadListings(),
            db.loadStories(uid),
            db.loadTotalUsers(),
            isAdminUser ? db.loadUserDirectory() : Promise.resolve([] as DirectoryUser[]),
            db.loadReadAlertIds(uid),
            db.loadMyVerificationRequests(uid),
            db.getVerificationMetrics(uid),
            isAdminUser ? db.loadVerificationQueue() : Promise.resolve([] as VerificationRequest[]),
          ])
        setUser(profile)
        setPosts(p)
        setEvents(e)
        setMemes(m)
        setResources(r)
        setCourses(c)
        setMemories(mem)
        setAnonymousPosts(anon)
        setChallenge(ch)
        setPastChallenges(past)
        setFriendships(fr)
        setConversations(conv)
        setDbNotifications(notif)
        setLuckEntries(luck)
        setFridayPortalOpenState(portal === 'true')
        setAdminAccount(admin)
        setGroups(grp)
        setListings(lst)
        setStories(storyList)
        setTotalUsers(total)
        setUserDirectory(dir)
        setReadAlertIds(alertReads)
        setMyVerificationRequests(myReqs)
        setMyVerificationMetrics(myMetrics)
        setVerificationQueue(queue)
        const activeId = activeConversationIdRef.current
        if (activeId) setMessages(await db.loadMessages(activeId))
        const activeGroup = activeGroupIdRef.current
        if (activeGroup) setGroupPosts(await db.loadGroupPosts(activeGroup, uid))
      } finally {
        setLoading(false)
      }
    },
    [clearAll],
  )

  // --- Auth bootstrap ------------------------------------------------------
  useEffect(() => {
    if (!supabaseStatus.configured) {
      setReady(true)
      return
    }
    let active = true
    void (async () => {
      const session = await db.getSession()
      if (!active) return
      await loadAll(session?.user?.id ?? null)
      if (active) setReady(true)
    })()
    const unsubscribe = db.onAuthChange((uid) => {
      void loadAll(uid)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [loadAll])

  // --- Realtime refresh ----------------------------------------------------
  useEffect(() => {
    if (!user || !db.isLive()) return
    let timer: number | undefined
    const unsubscribe = db.subscribeToTables(
      [
        'posts',
        'comments',
        'events',
        'event_rsvps',
        'memes',
        'challenges',
        'courses',
        'study_materials',
        'anonymous_posts',
        'user_memories',
        'notifications',
        'friendships',
        'conversations',
        'messages',
        'luck_entries',
        'app_settings',
        'groups',
        'group_members',
        'marketplace_listings',
        'post_likes',
        'stories',
        'strikes_log',
        'verification_requests',
      ],
      () => {
        // Debounce bursts of changes into a single refetch.
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          void loadAll(userIdRef.current)
        }, 700)
      },
    )
    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [user, loadAll])

  const refresh = useCallback(() => {
    void loadAll(userIdRef.current)
  }, [loadAll])

  // --- Auth actions --------------------------------------------------------
  const requireAuth = useCallback(() => {
    if (userIdRef.current) return true
    setAuthOpen(true)
    return false
  }, [])

  const signIn = useCallback(
    async (email: string, password: string) => {
      await db.signIn(email, password)
      setAuthOpen(false)
    },
    [],
  )

  const signUp = useCallback<AppContextValue['signUp']>(async (input) => {
    const result = await db.signUp(input)
    // Only close the auth prompt when a session was actually created; with
    // email confirmation the student still has to verify before signing in.
    if (!result.needsEmailConfirmation) setAuthOpen(false)
    return result
  }, [])

  const signOut = useCallback(async () => {
    await db.signOut()
    setUser(null)
    clearAll()
  }, [clearAll])

  // --- Feed actions --------------------------------------------------------
  const addPost = useCallback(
    async (input: NewPostInput) => {
      if (!requireAuth()) return
      const uid = userIdRef.current as string
      await dbCreatePost(uid, input)
      // Notify any students @mentioned / tagged in the post.
      const mentions = Array.from(new Set(input.mentions ?? [])).filter((id) => id && id !== uid)
      if (mentions.length > 0) {
        const snippet = input.text.trim().slice(0, 80)
        await db.notifyTaggedUsers(
          mentions,
          `${user?.name ?? 'Someone'} tagged you`,
          snippet || 'You were tagged in a new post.',
          '/',
        )
      }
      if (input.isChallengeEntry && challenge) {
        await db.createMemory(uid, {
          title: `${challenge.title} entry`,
          description: input.imageUrl
            ? 'Posted to the live feed and saved to your archive.'
            : 'Entered from the daily challenge banner.',
          emoji: '🏅',
          imageUrl: input.imageUrl,
          category: 'Challenge',
        })
      }
      refresh()
    },
    [challenge, refresh, requireAuth, user],
  )

  const reactToPost = useCallback(
    async (postId: string, reaction: ReactionType) => {
      if (!requireAuth()) return
      await db.toggleReaction('post', postId, reaction)
      refresh()
    },
    [refresh, requireAuth],
  )

  const votePoll = useCallback(
    async (postId: string, optionId: string) => {
      if (!requireAuth()) return
      await db.votePoll(postId, optionId)
      refresh()
    },
    [refresh, requireAuth],
  )

  const addComment = useCallback(
    async (postId: string, text: string) => {
      const trimmed = text.trim()
      if (!trimmed || !requireAuth()) return
      await db.addComment(postId, userIdRef.current as string, trimmed)
      refresh()
    },
    [refresh, requireAuth],
  )

  const deletePost = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId)
      await db.removeStorageFileByUrl('posts', target?.imageUrl)
      await db.deletePost(postId)
      refresh()
    },
    [posts, refresh],
  )

  /** Toggle the Facebook-style Like on a post (optimistic). */
  const togglePostLike = useCallback(
    async (postId: string) => {
      if (!requireAuth()) return
      const uid = userIdRef.current as string
      const target = posts.find((p) => p.id === postId)
      const liked = !(target?.myLike ?? false)
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, myLike: liked, likes: Math.max(p.likes + (liked ? 1 : -1), 0) }
            : p,
        ),
      )
      await db.togglePostLike(postId, uid, liked)
      refresh()
    },
    [posts, refresh, requireAuth],
  )

  /** Share a post: bump the counter server-side and return the new total. */
  const sharePost = useCallback(
    async (postId: string) => {
      if (!requireAuth()) return 0
      const total = await db.sharePost(postId)
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, shares: total } : p)))
      return total
    },
    [requireAuth],
  )

  // --- Branding (admin controlled) -----------------------------------------
  const saveBranding = useCallback(
    async (patch: Partial<AppBranding>) => {
      if (user?.role !== 'admin') return
      setBranding((prev) => ({ ...prev, ...patch }))
      await db.saveBranding(patch)
    },
    [user],
  )

  // --- Stories -------------------------------------------------------------
  const addStory = useCallback<AppContextValue['addStory']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createStory(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteStory = useCallback(
    async (storyId: string) => {
      await db.deleteStory(storyId)
      refresh()
    },
    [refresh],
  )

  const openStory = useCallback((authorId: string | null) => setActiveStoryAuthorId(authorId), [])

  /** Persist the signed-in user's display name, avatar, cover & nationwide identity. */
  const updateMyProfile = useCallback<AppContextValue['updateMyProfile']>(
    async (patch) => {
      const uid = userIdRef.current
      if (!uid) return
      const row: {
        name?: string
        avatar_url?: string | null
        cover_url?: string | null
        bio?: string
        favorite_quote?: string
        nationality?: string
        nationality_code?: string
        university?: string
        department?: string
        skills?: string[]
      } = {}
      if (patch.name !== undefined) row.name = patch.name
      if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl
      if (patch.coverUrl !== undefined) row.cover_url = patch.coverUrl
      if (patch.bio !== undefined) row.bio = patch.bio
      if (patch.favoriteQuote !== undefined) row.favorite_quote = patch.favoriteQuote
      if (patch.nationality !== undefined) row.nationality = patch.nationality
      if (patch.nationalityCode !== undefined) row.nationality_code = patch.nationalityCode
      if (patch.university !== undefined) row.university = patch.university
      if (patch.department !== undefined) row.department = patch.department
      if (patch.skills !== undefined) row.skills = patch.skills
      await db.updateProfile(uid, row)
      setUser((prev) => (prev ? { ...prev, ...patch } : prev))
    },
    [],
  )

  // --- Settings & Privacy --------------------------------------------------
  /** The signed-in user's Settings & Privacy tree, with defaults filled in. */
  const settings = useMemo<UserSettings>(
    () => user?.settings ?? DEFAULT_USER_SETTINGS,
    [user],
  )

  /** Deep-merge a Settings & Privacy patch and persist it for the signed-in user. */
  const saveSettings = useCallback(
    async (patch: DeepPartial<UserSettings>) => {
      const uid = userIdRef.current
      if (!uid) return
      const next = mergeUserSettings(user?.settings ?? DEFAULT_USER_SETTINGS, patch)
      setUser((prev) => (prev ? { ...prev, settings: next } : prev))
      await db.saveUserSettings(uid, next)
    },
    [user],
  )

  const changePassword = useCallback((password: string) => db.changePassword(password), [])

  // --- Admin — directory, analytics & strikes ------------------------------
  const refreshDirectory = useCallback(async () => {
    if (user?.role !== 'admin' || !db.isLive()) return
    const [dir, total] = await Promise.all([db.loadUserDirectory(), db.loadTotalUsers()])
    setUserDirectory(dir)
    setTotalUsers(total)
  }, [user])

  const loadStrikes = useCallback((studentId: string) => db.loadStrikesLog(studentId), [])

  const addStrike = useCallback(
    async (studentId: string, reason: string) => {
      if (user?.role !== 'admin') return
      await db.addStrike(studentId, reason)
      await refreshDirectory()
    },
    [user, refreshDirectory],
  )

  const removeStrike = useCallback(
    async (strikeId: string) => {
      if (user?.role !== 'admin') return
      await db.removeStrike(strikeId)
      await refreshDirectory()
    },
    [user, refreshDirectory],
  )

  // --- Verification badges (10-stage Blue / Black tiers) -------------------
  const refreshVerification = useCallback(async () => {
    const uid = userIdRef.current
    if (!uid || !db.isLive()) return
    const [mine, metrics] = await Promise.all([
      db.loadMyVerificationRequests(uid),
      db.getVerificationMetrics(uid),
    ])
    setMyVerificationRequests(mine)
    setMyVerificationMetrics(metrics)
    if (user?.role === 'admin') setVerificationQueue(await db.loadVerificationQueue())
  }, [user])

  const loadVerificationMetrics = useCallback(
    (studentId: string) => db.getVerificationMetrics(studentId),
    [],
  )

  const submitVerification = useCallback(
    async (input: db.NewVerificationRequestInput) => {
      await db.submitVerificationRequest(input)
      await refreshVerification()
    },
    [refreshVerification],
  )

  const saveVerificationConfig = useCallback(
    async (config: VerificationConfig) => {
      if (user?.role !== 'admin') return
      setVerificationConfigState(config)
      await db.saveVerificationConfig(config)
    },
    [user],
  )

  const reviewVerification = useCallback(
    async (requestId: string, status: 'approved' | 'rejected', stage: number, note: string) => {
      if (user?.role !== 'admin') return
      await db.reviewVerificationRequest(requestId, status, stage, note)
      await Promise.all([refreshVerification(), refreshDirectory()])
    },
    [user, refreshVerification, refreshDirectory],
  )

  const setUserVerification = useCallback(
    async (studentId: string, stage: number, note: string) => {
      if (user?.role !== 'admin') return
      await db.adminSetVerification(studentId, stage, note)
      await Promise.all([refreshVerification(), refreshDirectory()])
    },
    [user, refreshVerification, refreshDirectory],
  )

  const focusUser = useCallback((id: string | null) => setFocusUserId(id), [])

  const openDiscovery = useCallback((filters: DiscoveryFilters) => setDiscovery(filters), [])

  // --- Meme actions --------------------------------------------------------
  const reactToMeme = useCallback(
    async (memeId: string, reaction: ReactionType) => {
      if (!requireAuth()) return
      await db.toggleReaction('meme', memeId, reaction)
      refresh()
    },
    [refresh, requireAuth],
  )

  const addMeme = useCallback<AppContextValue['addMeme']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createMeme(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteMeme = useCallback(
    async (memeId: string) => {
      await db.deleteMeme(memeId)
      refresh()
    },
    [refresh],
  )

  // --- Event actions -------------------------------------------------------
  const toggleEventRegistration = useCallback(
    async (eventId: string) => {
      if (!requireAuth()) return
      const event = events.find((e) => e.id === eventId)
      if (!event) return
      await db.toggleEventRsvp(eventId, userIdRef.current as string, event.isRegistered)
      refresh()
    },
    [events, refresh, requireAuth],
  )

  const addEvent = useCallback<AppContextValue['addEvent']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createEvent(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteEvent = useCallback(
    async (eventId: string) => {
      await db.deleteEvent(eventId)
      refresh()
    },
    [refresh],
  )

  // --- Study Vault actions -------------------------------------------------
  const toggleResourceSaved = useCallback(
    async (resourceId: string) => {
      if (!requireAuth()) return
      const resource = resources.find((r) => r.id === resourceId)
      if (!resource) return
      await db.toggleSavedMaterial(userIdRef.current as string, resourceId, Boolean(resource.saved))
      if (!resource.saved) {
        await db.createMemory(userIdRef.current as string, {
          title: `${resource.title} (bookmarked)`,
          description: 'Saved from the Study Vault.',
          emoji: '📌',
          category: 'Study',
        })
      }
      refresh()
    },
    [resources, refresh, requireAuth],
  )

  const addResource = useCallback<AppContextValue['addResource']>(
    async (input) => {
      if (!requireAuth()) return
      const uid = userIdRef.current as string
      await db.createMaterial(uid, {
        title: input.title,
        course: input.course,
        department: input.department,
        level: input.level,
        type: input.type,
        size: input.size ?? '1.8 MB',
        fileUrl: input.fileUrl,
        uploaderName: user?.name ?? 'KOKO Student',
      })
      refresh()
    },
    [refresh, requireAuth, user],
  )

  const addCourse = useCallback<AppContextValue['addCourse']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createCourse(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const verifyCourse = useCallback(
    async (courseId: string) => {
      await db.verifyCourse(courseId)
      refresh()
    },
    [refresh],
  )

  const updateCourse = useCallback(
    async (courseId: string, patch: { code: string; title: string }) => {
      await db.updateCourse(courseId, patch)
      refresh()
    },
    [refresh],
  )

  const deleteCourse = useCallback(
    async (courseId: string) => {
      await db.deleteCourse(courseId)
      refresh()
    },
    [refresh],
  )

  const verifyResource = useCallback(
    async (resourceId: string) => {
      await db.verifyMaterial(resourceId)
      refresh()
    },
    [refresh],
  )

  const updateResource = useCallback(
    async (resourceId: string, patch: { title: string; course: string; type: StudyResource['type'] }) => {
      await db.updateMaterial(resourceId, patch)
      refresh()
    },
    [refresh],
  )

  const deleteResource = useCallback(
    async (resourceId: string) => {
      const target = resources.find((r) => r.id === resourceId)
      await db.removeStorageFileByUrl('study-vault', target?.fileUrl)
      await db.deleteMaterial(resourceId)
      refresh()
    },
    [resources, refresh],
  )

  // --- Archive -------------------------------------------------------------
  const addMemory = useCallback<AppContextValue['addMemory']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createMemory(userIdRef.current as string, {
        title: input.title,
        description: input.description,
        emoji: input.emoji,
        imageUrl: input.imageUrl,
        category: input.category,
      })
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteMemory = useCallback(
    async (memoryId: string) => {
      await db.deleteMemory(memoryId)
      refresh()
    },
    [refresh],
  )

  // --- Friday Night Tea Room ----------------------------------------------
  const addAnonymousPost = useCallback<AppContextValue['addAnonymousPost']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createAnonymousPost(input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const reactToAnonymousPost = useCallback(
    async (postId: string, reaction: TeaReaction) => {
      if (!requireAuth()) return
      await db.toggleReaction('anonymous', postId, reaction)
      refresh()
    },
    [refresh, requireAuth],
  )

  const flagAnonymousPost = useCallback(
    async (postId: string) => {
      if (!requireAuth()) return
      await db.flagAnonymousPost(postId)
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteAnonymousPost = useCallback(
    async (postId: string) => {
      const target = anonymousPosts.find((p) => p.id === postId)
      await db.removeStorageFileByUrl('friday-receipts', target?.mediaUrl)
      await db.deleteAnonymousPost(postId)
      refresh()
    },
    [anonymousPosts, refresh],
  )

  // --- Challenges (admin) --------------------------------------------------
  const saveChallenge = useCallback<AppContextValue['saveChallenge']>(
    async (input) => {
      if (!requireAuth()) return
      await db.saveActiveChallenge(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  // --- Friends -------------------------------------------------------------
  const searchStudents = useCallback((query: string) => {
    return db.searchStudents(query, userIdRef.current ?? undefined)
  }, [])

  const discoverStudents = useCallback<AppContextValue['discoverStudents']>((opts) => {
    return db.discoverStudents({ ...opts, excludeId: userIdRef.current ?? undefined })
  }, [])

  const sendFriendRequest = useCallback(
    async (addresseeId: string) => {
      if (!requireAuth()) return
      await db.sendFriendRequest(userIdRef.current as string, addresseeId)
      refresh()
    },
    [refresh, requireAuth],
  )

  const respondToFriendRequest = useCallback(
    async (friendshipId: string, status: 'accepted' | 'declined') => {
      await db.respondToFriendRequest(friendshipId, status)
      refresh()
    },
    [refresh],
  )

  const removeFriendship = useCallback(
    async (friendshipId: string) => {
      await db.removeFriendship(friendshipId)
      refresh()
    },
    [refresh],
  )

  // --- Direct messaging ----------------------------------------------------
  const openConversation = useCallback(
    async (otherId: string) => {
      if (!requireAuth()) return
      const uid = userIdRef.current as string
      const convId = await db.startConversation(uid, otherId)
      if (!convId) return
      setActiveConversationId(convId)
      setMessages(await db.loadMessages(convId))
      setDmContext(null)
      await db.markConversationRead(convId, uid)
      refresh()
    },
    [refresh, requireAuth],
  )

  const closeConversation = useCallback(() => {
    setActiveConversationId(null)
    setMessages([])
    setDmContext(null)
  }, [])

  const sendMessage = useCallback(
    async (body: string) => {
      const trimmed = body.trim()
      const convId = activeConversationIdRef.current
      if (!trimmed || !convId || !requireAuth()) return
      await db.sendMessage(convId, userIdRef.current as string, trimmed)
      setMessages(await db.loadMessages(convId))
      refresh()
    },
    [refresh, requireAuth],
  )

  /** Open a DM with a Marketplace vendor, tagged with the listing title. */
  const openVendorChat = useCallback(
    async (otherId: string, listingTitle: string) => {
      if (!requireAuth()) return
      const uid = userIdRef.current as string
      const convId = await db.startConversation(uid, otherId)
      if (!convId) return
      setActiveConversationId(convId)
      setMessages(await db.loadMessages(convId))
      setDmContext(listingTitle)
      await db.markConversationRead(convId, uid)
      refresh()
    },
    [refresh, requireAuth],
  )

  // --- Daily Challenge & Luck ----------------------------------------------
  const enterLuck = useCallback(
    async (note = '') => {
      if (!requireAuth()) return
      await db.enterLuckDraw(userIdRef.current as string, note)
      refresh()
    },
    [refresh, requireAuth],
  )

  const spinLuckWinner = useCallback(
    async (entryId: string) => {
      if (user?.role !== 'admin') return
      await db.spinLuckWinner(entryId)
      refresh()
    },
    [user, refresh],
  )

  const deleteLuckEntry = useCallback(
    async (entryId: string) => {
      if (user?.role !== 'admin') return
      await db.deleteLuckEntry(entryId)
      refresh()
    },
    [user, refresh],
  )

  // --- Friday Night portal lock (admin only) -------------------------------
  const setFridayPortalOpen = useCallback(
    async (open: boolean) => {
      if (user?.role !== 'admin') return
      await db.setAppSetting(db.FRIDAY_PORTAL_KEY, open ? 'true' : 'false')
      setFridayPortalOpenState(open)
      refresh()
    },
    [user, refresh],
  )

  const focusPost = useCallback((id: string | null) => setFocusPostId(id), [])

  // --- Groups --------------------------------------------------------------
  const openGroup = useCallback(
    async (groupId: string) => {
      if (!requireAuth()) return
      setActiveGroupId(groupId)
      setGroupPosts(await db.loadGroupPosts(groupId, userIdRef.current))
    },
    [requireAuth],
  )

  const closeGroup = useCallback(() => {
    setActiveGroupId(null)
    setGroupPosts([])
  }, [])

  const createGroup = useCallback<AppContextValue['createGroup']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createGroup(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const joinGroup = useCallback(
    async (groupId: string, privacy: 'public' | 'private') => {
      if (!requireAuth()) return
      await db.joinGroup(userIdRef.current as string, groupId, privacy)
      refresh()
    },
    [refresh, requireAuth],
  )

  const leaveGroup = useCallback(
    async (groupId: string) => {
      if (!requireAuth()) return
      await db.leaveGroup(userIdRef.current as string, groupId)
      if (activeGroupIdRef.current === groupId) closeGroup()
      refresh()
    },
    [closeGroup, refresh, requireAuth],
  )

  const addGroupPost = useCallback(
    async (groupId: string, input: { text: string; imageUrl?: string }) => {
      if (!requireAuth()) return
      await dbCreatePost(userIdRef.current as string, {
        text: input.text,
        imageUrl: input.imageUrl,
        category: 'General',
        groupId,
      })
      setGroupPosts(await db.loadGroupPosts(groupId, userIdRef.current))
      refresh()
    },
    [refresh, requireAuth],
  )

  const deleteGroup = useCallback(
    async (groupId: string) => {
      await db.deleteGroup(groupId)
      if (activeGroupIdRef.current === groupId) closeGroup()
      refresh()
    },
    [closeGroup, refresh],
  )

  const approveGroupMember = useCallback(
    async (groupId: string, memberId: string) => {
      await db.approveGroupMember(groupId, memberId)
      refresh()
    },
    [refresh],
  )

  /** Invite a specific student to a group (owner/admin, invite-only groups). */
  const inviteToGroup = useCallback(
    async (groupId: string, memberId: string) => {
      if (!requireAuth()) return
      await db.inviteToGroup(groupId, memberId)
      refresh()
    },
    [refresh, requireAuth],
  )

  /** The invited student accepts or declines their invitation. */
  const respondToGroupInvite = useCallback(
    async (groupId: string, accept: boolean) => {
      const uid = userIdRef.current
      if (!uid) return
      await db.respondToGroupInvite(groupId, uid, accept)
      refresh()
    },
    [refresh],
  )

  // --- Marketplace ---------------------------------------------------------
  const addListing = useCallback<AppContextValue['addListing']>(
    async (input) => {
      if (!requireAuth()) return
      await db.createListing(userIdRef.current as string, input)
      refresh()
    },
    [refresh, requireAuth],
  )

  const updateListing = useCallback(
    async (id: string, patch: Partial<db.NewListingInput>) => {
      await db.updateListing(id, patch)
      refresh()
    },
    [refresh],
  )

  const setListingAvailability = useCallback(
    async (id: string, isAvailable: boolean) => {
      await db.setListingAvailability(id, isAvailable)
      refresh()
    },
    [refresh],
  )

  /** Approve or reject a marketplace listing (admin only). */
  const setListingApproval = useCallback(
    async (id: string, status: ListingApprovalStatus, reason?: string) => {
      if (user?.role !== 'admin') return
      await db.setListingApproval(id, status, reason)
      refresh()
    },
    [user, refresh],
  )

  const deleteListing = useCallback(
    async (id: string) => {
      const target = listings.find((l) => l.id === id)
      await Promise.all((target?.images ?? []).map((url) => db.removeStorageFileByUrl('marketplace', url)))
      await db.deleteListing(id)
      refresh()
    },
    [listings, refresh],
  )

  const myGroups = useMemo(
    () => groups.filter((g) => isGroupMember(g.myMembership)),
    [groups],
  )

  /** Persist the admin-managed structured-tag catalogue. */
  const saveTagCatalogue = useCallback(
    async (catalogue: TagCatalogue) => {
      if (user?.role !== 'admin') return
      setTagCatalogue(catalogue)
      await db.saveTagCatalogue(catalogue)
    },
    [user],
  )

  /** Author ids with a live 24h story — drives the coral ring everywhere. */
  const storyAuthorIds = useMemo(() => new Set(stories.map((g) => g.author.id)), [stories])

  /** Stamp `hasStory` onto post + comment authors so avatars draw the ring. */
  const withStory = useCallback(
    (list: Post[]): Post[] =>
      list.map((p) => ({
        ...p,
        author: storyAuthorIds.has(p.author.id) ? { ...p.author, hasStory: true } : p.author,
        comments: p.comments.map((c) =>
          storyAuthorIds.has(c.author.id) ? { ...c, author: { ...c.author, hasStory: true } } : c,
        ),
      })),
    [storyAuthorIds],
  )

  const postsWithStory = useMemo(() => withStory(posts), [posts, withStory])
  const groupPostsWithStory = useMemo(() => withStory(groupPosts), [groupPosts, withStory])

  // --- Notifications (live from the DB + a few derived reminders) ----------
  const notifications = useMemo<AppNotification[]>(() => {
    if (!user) return []
    const list: AppNotification[] = [...dbNotifications]
    posts
      .filter((p) => p.author.id === user.id)
      .forEach((post) => {
        post.comments
          .filter((c) => c.author.id !== user.id)
          .forEach((c) => {
            list.push({
              id: `comment-${c.id}`,
              title: `${c.author.name} commented`,
              body: c.text.slice(0, 80),
              createdAt: c.createdAt,
              read: readAlertIds.includes(`comment-${c.id}`) || c.createdAt <= notificationsReadAt,
              type: 'comment',
            })
          })
      })
    if (challenge) {
      list.push({
        id: `challenge-${challenge.id}`,
        title: 'Daily Challenge is live',
        body: challenge.theme || challenge.title,
        createdAt: challenge.endsAt,
        read: readAlertIds.includes(`challenge-${challenge.id}`) || challenge.endsAt <= notificationsReadAt,
        type: 'challenge',
      })
    }
    const status = getFridayRoomStatus()
    const fridayId = `friday-${fridaySessionDates().current}`
    list.push({
      id: fridayId,
      title: status.state === 'live' ? 'Friday Night Tea Room is LIVE' : 'Friday Night Tea Room',
      body:
        status.state === 'live'
          ? 'Drop your receipts before the midnight lock.'
          : 'Opens Friday at 11:00 PM WAT — bring your receipts.',
      createdAt: new Date(status.opensAt).toISOString(),
      read: readAlertIds.includes(fridayId),
      type: 'friday',
    })
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 30)
  }, [user, posts, challenge, notificationsReadAt, readAlertIds, dbNotifications])

  const unreadNotifications = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  const unreadMentions = useMemo(
    () => dbNotifications.filter((n) => n.type === 'mention' && !n.read),
    [dbNotifications],
  )

  const markAllNotificationsReadCallback = useCallback(async () => {
    setNotificationsReadAt(new Date().toISOString())
    const uid = userIdRef.current
    // Also persist the read state of the derived (synthetic) alerts, which are
    // not real rows in `notifications`.
    const alertIds = notifications.filter((n) => isSyntheticAlertId(n.id)).map((n) => n.id)
    setReadAlertIds((prev) => Array.from(new Set([...prev, ...alertIds])))
    await Promise.all([
      uid ? db.markAllNotificationsRead(uid) : Promise.resolve(),
      uid ? db.markAlertsRead(uid, alertIds) : Promise.resolve(),
    ])
    refresh()
  }, [notifications, refresh])

  const markNotificationRead = useCallback(async (id: string) => {
    const uid = userIdRef.current
    if (isSyntheticAlertId(id)) {
      setReadAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
      if (uid) await db.markAlertsRead(uid, [id])
      return
    }
    await db.markNotificationRead(id)
    setDbNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])

  const friends = useMemo(() => friendships.filter((f) => f.status === 'accepted'), [friendships])
  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && !f.outgoing),
    [friendships],
  )
  const outgoingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.outgoing),
    [friendships],
  )
  const unreadMessages = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread, 0),
    [conversations],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      supabase: supabaseStatus,
      ready,
      loading,
      user,
      isAdmin: user?.role === 'admin',
      authOpen,
      openAuth: () => setAuthOpen(true),
      closeAuth: () => setAuthOpen(false),
      requireAuth,
      signIn,
      signUp,
      signOut,
      posts: postsWithStory,
      challenge,
      pastChallenges,
      events,
      memes,
      resources,
      courses,
      memories,
      notifications,
      room: fridayRoom,
      anonymousPosts,
      unreadNotifications,
      addPost,
      reactToPost,
      togglePostLike,
      sharePost,
      votePoll,
      addComment,
      deletePost,
      branding,
      saveBranding,
      stories,
      addStory,
      deleteStory,
      activeStoryAuthorId,
      openStory,
      updateMyProfile,
      settings,
      saveSettings,
      changePassword,
      userDirectory,
      totalUsers,
      refreshDirectory,
      loadStrikes,
      addStrike,
      removeStrike,
      focusUserId,
      focusUser,
      discovery,
      openDiscovery,
      reactToMeme,
      addMeme,
      deleteMeme,
      toggleEventRegistration,
      addEvent,
      deleteEvent,
      toggleResourceSaved,
      addResource,
      addCourse,
      verifyCourse,
      updateCourse,
      deleteCourse,
      verifyResource,
      updateResource,
      deleteResource,
      addMemory,
      deleteMemory,
      addAnonymousPost,
      reactToAnonymousPost,
      flagAnonymousPost,
      deleteAnonymousPost,
      saveChallenge,
      markNotificationsRead: markAllNotificationsReadCallback,
      markAllNotificationsRead: markAllNotificationsReadCallback,
      markNotificationRead,
      unreadMentions,
      friendships,
      friends,
      incomingRequests,
      outgoingRequests,
      searchStudents,
      discoverStudents,
      sendFriendRequest,
      respondToFriendRequest,
      removeFriendship,
      conversations,
      messages,
      activeConversationId,
      openConversation,
      closeConversation,
      sendMessage,
      unreadMessages,
      dmContext,
      openVendorChat,
      luckEntries,
      enterLuck,
      spinLuckWinner,
      deleteLuckEntry,
      groups,
      myGroups,
      activeGroupId,
      groupPosts: groupPostsWithStory,
      openGroup,
      closeGroup,
      createGroup,
      joinGroup,
      leaveGroup,
      addGroupPost,
      deleteGroup,
      approveGroupMember,
      inviteToGroup,
      respondToGroupInvite,
      listings,
      addListing,
      updateListing,
      setListingAvailability,
      setListingApproval,
      deleteListing,
      verificationConfig,
      myVerificationRequests,
      verificationQueue,
      myVerificationMetrics,
      refreshVerification,
      loadVerificationMetrics,
      submitVerification,
      saveVerificationConfig,
      reviewVerification,
      setUserVerification,
      tagCatalogue,
      saveTagCatalogue,
      fridayPortalOpen,
      setFridayPortalOpen,
      focusPostId,
      focusPost,
      adminAccount,
    }),
    [
      ready,
      loading,
      user,
      authOpen,
      requireAuth,
      signIn,
      signUp,
      signOut,
      postsWithStory,
      challenge,
      pastChallenges,
      events,
      memes,
      resources,
      courses,
      memories,
      notifications,
      anonymousPosts,
      unreadNotifications,
      addPost,
      reactToPost,
      togglePostLike,
      sharePost,
      votePoll,
      addComment,
      deletePost,
      branding,
      saveBranding,
      stories,
      addStory,
      deleteStory,
      activeStoryAuthorId,
      openStory,
      updateMyProfile,
      settings,
      saveSettings,
      changePassword,
      userDirectory,
      totalUsers,
      refreshDirectory,
      loadStrikes,
      addStrike,
      removeStrike,
      focusUserId,
      focusUser,
      discovery,
      openDiscovery,
      reactToMeme,
      addMeme,
      deleteMeme,
      toggleEventRegistration,
      addEvent,
      deleteEvent,
      toggleResourceSaved,
      addResource,
      addCourse,
      verifyCourse,
      updateCourse,
      deleteCourse,
      verifyResource,
      updateResource,
      deleteResource,
      addMemory,
      deleteMemory,
      addAnonymousPost,
      reactToAnonymousPost,
      flagAnonymousPost,
      deleteAnonymousPost,
      saveChallenge,
      markAllNotificationsReadCallback,
      markNotificationRead,
      unreadMentions,
      friendships,
      friends,
      incomingRequests,
      outgoingRequests,
      searchStudents,
      discoverStudents,
      sendFriendRequest,
      respondToFriendRequest,
      removeFriendship,
      conversations,
      messages,
      activeConversationId,
      openConversation,
      closeConversation,
      sendMessage,
      unreadMessages,
      dmContext,
      openVendorChat,
      luckEntries,
      enterLuck,
      spinLuckWinner,
      deleteLuckEntry,
      groups,
      myGroups,
      activeGroupId,
      groupPostsWithStory,
      openGroup,
      closeGroup,
      createGroup,
      joinGroup,
      leaveGroup,
      addGroupPost,
      deleteGroup,
      approveGroupMember,
      inviteToGroup,
      respondToGroupInvite,
      listings,
      addListing,
      updateListing,
      setListingAvailability,
      setListingApproval,
      deleteListing,
      verificationConfig,
      myVerificationRequests,
      verificationQueue,
      myVerificationMetrics,
      refreshVerification,
      loadVerificationMetrics,
      submitVerification,
      saveVerificationConfig,
      reviewVerification,
      setUserVerification,
      tagCatalogue,
      saveTagCatalogue,
      fridayPortalOpen,
      setFridayPortalOpen,
      focusPostId,
      focusPost,
      adminAccount,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

/** Access the KOKO app store. Must be used inside <AppProvider>. */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within <AppProvider>')
  return ctx
}
