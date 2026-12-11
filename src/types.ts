// ---------------------------------------------------------------------------
// KOKO — shared domain types
// ---------------------------------------------------------------------------
// These types describe the UI-facing shape of the data used across the app.
// They are mapped from the Supabase Postgres rows in `src/lib/db.ts`, so the
// component tree only ever works with these friendly objects.
// ---------------------------------------------------------------------------

/** Whether an account can moderate content. Mirrors `profiles.role`. */
export type Role = 'admin' | 'student'

/**
 * 10-stage verification tier. `none` = Stage 0 (unverified), `blue` = Stages
 * 1–5 (basic verification) and `black` = Stages 6–10 (premium monetized
 * creator badges, the Stage 10 "KOKO Icon").
 */
export type VerificationTier = 'none' | 'blue' | 'black'

/** How a student qualified for a badge upgrade request. */
export type VerificationPath = 'paid' | 'earned_consistency'

/** A verification request's lifecycle in the Admin Verification Queue. */
export type VerificationRequestStatus = 'pending' | 'approved' | 'rejected'

/** Live eligibility numbers frozen onto a request when it is submitted. */
export interface VerificationMetrics {
  posts: number
  comments: number
  likes: number
  friends: number
  strikes: number
  accountDays: number
}

/**
 * One badge-upgrade request (maps to the `verification_requests` table).
 * Submitting never grants the badge — it only queues the request for Admin
 * review (`status === 'pending'`).
 */
export interface VerificationRequest {
  id: string
  userId: string
  requestedStage: number
  tierType: 'blue' | 'black'
  qualificationPath: VerificationPath
  paymentReference: string
  paymentAmount: number | null
  paymentProofUrl: string
  metricsSnapshot: Partial<VerificationMetrics>
  status: VerificationRequestStatus
  adminNote: string
  grantedStage: number | null
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
  /** The requesting student's author reference (joined for the admin queue). */
  author?: Author
}

/** Physical campus locations a post can be tagged with. */
export type LocationTag = 'Main Campus' | 'Mini Campus' | 'Giri' | 'Library' | 'Hostel'

/** Feed category tags available when composing a post. */
export type CategoryTag =
  | 'General'
  | 'Challenge Entry'
  | 'Roommate / Connect'
  | 'Lost & Found'
  | 'Hostel & Roommates'
  | '#SUGC'

/** Who is allowed to see a post (enforced by RLS on `posts.audience`). */
export type PostAudience = 'public' | 'friends' | 'only_me'

/** The six supported emoji reactions. */
export type ReactionType = 'love' | 'laugh' | 'like' | 'shock' | 'fire' | 'dislike'

/**
 * Scope selector shared by the Home feed, Marketplace and Friends screens:
 * `campus` restricts results to the signed-in student's own university,
 * `country` opens their whole country, and `africa` the whole pan-African
 * network.
 */
export type CampusScope = 'campus' | 'country' | 'africa'

/** Filters seeded by tapping a skill badge to discover nationwide peers. */
export interface DiscoveryFilters {
  /** Restrict discovery to students who have this exact skill. */
  skill?: string
  /** Restrict discovery to one exact university. */
  university?: string
}

/** A lightweight author reference used on posts, comments and memes. */
export interface Author {
  id: string
  name: string
  handle: string
  /** Optional Supabase Storage avatar URL. */
  avatarUrl?: string
  /** Tailwind gradient classes used as a fallback avatar background. */
  avatarGradient?: string
  department: string
  level: string
  /** Country of origin — "Nigeria" by default. Drives the flag badge. */
  nationality?: string
  /** ISO-3166 alpha-2 code (e.g. "NG") used to render the country flag emoji. */
  nationalityCode?: string
  /** The student's university (nationwide network). */
  university?: string
  /** Preset + custom skill labels, e.g. ["Tech & Coding", "Dancing"]. */
  skills?: string[]
  /**
   * True when this author is a KOKO admin. Admins are shown anonymously across
   * the whole UI as the official "KOKO" identity — their real name, @handle,
   * avatar and student details are never exposed to students.
   */
  isAdmin?: boolean
  /** True when this author has a live (non-expired) 24h story — draws the coral story ring. */
  hasStory?: boolean
  /** 10-stage verification: 0 = unverified, 1–5 = Blue Tier, 6–10 = Black Tier. */
  verificationStage?: number
  /** Badge tier derived from `verificationStage`. */
  verificationTier?: VerificationTier
  /** True for the premium (Black Tier) monetized badge. */
  isMonetizedBadge?: boolean
  /** Feed-ranking weight (1.0 unverified → 5.0 at Stage 10). */
  boostMultiplier?: number
}

/** The signed-in user's profile (maps to the `profiles` table). */
export interface User {
  id: string
  name: string
  /** Unique handle, without the leading "@". */
  username: string
  /** Display handle with the leading "@", e.g. "@jamiu". */
  handle: string
  email: string
  faculty: string
  department: string
  level: string
  /** Country of origin — "Nigeria" by default. */
  nationality: string
  /** ISO-3166 alpha-2 code (e.g. "NG") used to render the flag emoji. */
  nationalityCode: string
  /** The student's university (nationwide network). */
  university: string
  /** Preset + custom skill labels chosen at sign-up / in Edit Profile. */
  skills: string[]
  avatarUrl?: string
  avatarGradient?: string
  /** Supabase Storage URL for the profile's Facebook-style cover/banner photo. */
  coverUrl?: string
  bio: string
  /** Optional favourite quote shown beneath the bio on the profile header. */
  favoriteQuote: string
  /** Optional connection tag shown on the profile, e.g. "#SUGC". */
  connectionTag: string
  role: Role
  stampsCount: number
  challengeWins: number
  joinedAt: string
  /** Facebook-style Settings & Privacy tree (maps to `profiles.user_settings`). */
  settings: UserSettings
  /** 10-stage verification: 0 = unverified, 1–5 = Blue Tier, 6–10 = Black Tier. */
  verificationStage: number
  /** Badge tier derived from `verificationStage`. */
  verificationTier: VerificationTier
  /** True for the premium (Black Tier) monetized badge. */
  isMonetizedBadge: boolean
  /** Feed-ranking weight (1.0 unverified → 5.0 at Stage 10). */
  boostMultiplier: number
}

export interface PollOption {
  id: string
  label: string
  votes: number
}

export interface Poll {
  id: string
  question: string
  options: PollOption[]
  /** ISO timestamp for the voting cutoff. */
  endsAt: string
  /** Option id the current user voted for (null when they have not voted). */
  myVote: string | null
}

export interface Comment {
  id: string
  author: Author
  text: string
  createdAt: string
  likes: number
}

export interface Post {
  id: string
  author: Author
  text: string
  imageUrl?: string
  location?: LocationTag
  category: CategoryTag
  poll?: Poll
  /** Live reaction counters keyed by reaction type. */
  reactions: Record<ReactionType, number>
  /** The reaction the current user has applied (one per post). */
  myReaction: ReactionType | null
  /** Total likes from `post_likes` (the Facebook-style Like button). */
  likes: number
  /** Whether the signed-in user has liked this post. */
  myLike: boolean
  /** Total share count (incremented by the Share button). */
  shares: number
  comments: Comment[]
  createdAt: string
  /** Marks posts submitted as a daily-challenge entry. */
  isChallengeEntry?: boolean
  /**
   * True when posted anonymously ("Campus Tea"): the feed hides the author's
   * name and avatar behind "Anonymous Student" + their university. The real
   * `author_id` is still stored so KOKO Admin can trace and moderate it.
   */
  isAnonymous?: boolean
  /** Department tagged on challenge entries. */
  departmentTag?: string
  /** Structured tags (Departments / Places / Communities) chosen in the composer. */
  tags?: string[]
  /** Facebook-style coloured/swatch background applied to a text-only post. */
  backgroundStyle?: string
  /** Who can see this post. */
  audience?: PostAudience
}

/** The featured Daily Challenge (maps to the `challenges` table). */
export interface Challenge {
  id: string
  title: string
  theme: string
  description: string
  /** ISO timestamp — voting cutoff at end of day. */
  endsAt: string
  participants: number
  entries: number
  isActive?: boolean
}

/** A campus event listed in the Events tab. */
export interface CampusEvent {
  id: string
  title: string
  description: string
  /** ISO timestamp of when the event starts. */
  startsAt: string
  location: string
  category: 'Academic' | 'Social' | 'Sports' | 'Faith' | 'Career'
  host: string
  isRegistered: boolean
  attendees: number
}

/** A meme shared in the Memes tab. */
export interface Meme {
  id: string
  author: Author
  caption: string
  /** Emoji-style gradient used as illustration when no image is present. */
  emoji: string
  /** Optional uploaded meme image. */
  imageUrl?: string
  reactions: Record<ReactionType, number>
  myReaction: ReactionType | null
  createdAt: string
  tags: string[]
}

/**
 * A course folder in the Study Vault. The drill-down is
 * Faculty → Department → Level → Course, and every material hangs off a course.
 */
export interface Course {
  id: string
  /** Course code, e.g. "MTH 301". */
  code: string
  /** Course title, e.g. "Metric Spaces". */
  title: string
  facultyId: string
  department: string
  level: string
  /** False until an admin verifies a student-submitted course. */
  verified: boolean
}

/** An academic resource stored in the Study Vault / cloud archive. */
export interface StudyResource {
  id: string
  title: string
  /** Course code this material belongs to, e.g. "CSC 301". */
  course: string
  department: string
  level: string
  type: 'PDF' | 'Slides' | 'Past Question' | 'Note'
  /** Human readable size, e.g. "2.4 MB". */
  size: string
  downloads: number
  uploadedBy: string
  createdAt: string
  saved?: boolean
  /** False until an admin verifies the upload. */
  verified: boolean
  /** Supabase Storage URL for the uploaded file, when present. */
  fileUrl?: string
}

/** A saved item in the user's Profile Cloud Archive. */
export interface MemoryItem {
  id: string
  title: string
  description: string
  /** Emoji used as a lightweight visual when no image exists. */
  emoji: string
  imageUrl?: string
  category: 'Challenge' | 'Event' | 'Upload' | 'Study'
  createdAt: string
}

export interface AppNotification {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
  type: 'reaction' | 'comment' | 'event' | 'friday' | 'challenge' | 'mention' | 'message' | 'system'
  /** In-app route the notification should jump to, e.g. `/post/{id}`. */
  link?: string
  /** The user whose action triggered the notification (e.g. the @koko mentioner). */
  actor?: Author
}

/** Friend-request lifecycle between two students. */
export type FriendStatus = 'pending' | 'accepted' | 'declined'

/** A friendship row plus the resolved "other" party for the signed-in user. */
export interface Friendship {
  id: string
  requesterId: string
  addresseeId: string
  status: FriendStatus
  /** The participant who is *not* the signed-in user. */
  other: Author
  /** True when the signed-in user sent this request. */
  outgoing: boolean
  createdAt: string
}

export interface ChatMessage {
  id: string
  conversationId: string
  senderId: string
  body: string
  createdAt: string
  read: boolean
}

/** A direct-message thread, resolved from the signed-in user's perspective. */
export interface Conversation {
  id: string
  /** Participants as profile ids (includes the signed-in user). */
  participants: string[]
  /** The other participant. */
  other: Author
  lastBody: string
  lastMessageAt: string
  /** Count of the other party's messages the signed-in user has not read. */
  unread: number
}

/** One entry in the Daily Challenge & Luck draw (admin spins the winner). */
export interface LuckEntry {
  id: string
  userId: string
  user: Author
  note: string
  isWinner: boolean
  createdAt: string
}

/** Static configuration for the recurring Friday Night Room. */
export interface FridayRoom {
  id: string
  title: string
  topic: string
  host: string
  description: string
}

/** The tea/drama reactions available on anonymous Friday Night drops. */
export type TeaReaction = 'tea' | 'hot' | 'dead' | 'shocked' | 'savage' | 'cap'

/**
 * An anonymous Friday Night Tea Room "drop".
 *
 * NOTE: identity is deliberately stripped — there is no `authorName` or
 * `authorAvatar` field. Only a generated, per-session `anonymousId` handle is
 * stored and displayed.
 */
export interface AnonymousPost {
  id: string
  /** Display handle only, e.g. "Anonymous Student #104". Never a real identity. */
  anonymousId: string
  text: string
  /** Supabase Storage public URL for the attached receipt. */
  mediaUrl?: string
  /** Whether the attached receipt is a photo or a short video. */
  mediaType: 'image' | 'video' | null
  reactions: Record<TeaReaction, number>
  myReaction: TeaReaction | null
  /** Number of times the drop has been flagged for moderation. */
  flags: number
  /** Auto-hidden once `flags` reaches the moderation threshold. */
  hidden: boolean
  createdAt: string
  /** The Friday session this drop belongs to, as `YYYY-MM-DD`. */
  sessionDate: string
}

/** A student-run community group. */
export interface Group {
  id: string
  name: string
  description: string
  category: string
  coverUrl?: string
  privacy: 'public' | 'private'
  createdBy: string
  creator: Author
  createdAt: string
  memberCount: number
  /** The signed-in user's membership status, or null when not a member. */
  myMembership: GroupMemberStatus | null
  myRole: GroupMemberRole | null
}

/** A member role inside a group. */
export type GroupMemberRole = 'owner' | 'member'

/** A row in `group_members`. `invited`/`accepted` power invite-only groups. */
export type GroupMemberStatus = 'active' | 'pending' | 'invited' | 'accepted'

/** A row in `group_members`. */
export interface GroupMembership {
  groupId: string
  userId: string
  role: GroupMemberRole
  status: GroupMemberStatus
}

/** A member of a group, resolved with their profile. */
export interface GroupMember {
  groupId: string
  user: Author
  role: GroupMemberRole
  status: GroupMemberStatus
  createdAt: string
}

/** True when the membership status grants full access to the group. */
export function isGroupMember(status: GroupMemberStatus | null): boolean {
  return status === 'active' || status === 'accepted'
}

/** Marketplace categories a vendor can list under. */
export type MarketplaceCategory =
  | 'Food & Snacks'
  | 'Photocopy & Printing'
  | 'Books & Supplies'
  | 'Gadgets & Accessories'
  | 'Fashion & Beauty'
  | 'Services'
  | 'Lost & Found'
  | 'Hostel & Roommates'

/** Admin approval state of a marketplace listing. */
export type ListingApprovalStatus = 'pending' | 'approved' | 'rejected'

/** A campus shop / student-vendor listing in the Marketplace. */
export interface MarketplaceListing {
  id: string
  sellerId: string
  seller: Author
  shopName: string
  title: string
  category: MarketplaceCategory
  /** Numeric price in Naira; null when only a free-form note is given. */
  price: number | null
  /** Free-form price label, e.g. "₦50 per page" or "From ₦1,500". */
  priceNote: string
  description: string
  locationHint: string
  images: string[]
  isAvailable: boolean
  /** Admin approval state — only `approved` listings appear in public Browse. */
  approvalStatus: ListingApprovalStatus
  /** Optional reason supplied by an admin when rejecting. */
  rejectionReason?: string
  createdAt: string
}

// ---------------------------------------------------------------------------
// Structured post tags (Departments / Places / Communities)
// ---------------------------------------------------------------------------

/** The three admin-managed structured-tag categories. */
export type TagGroupKey = 'department' | 'location' | 'community'

/** A selectable structured tag a student can attach to a post. */
export interface AppTag {
  id: string
  group: TagGroupKey
  label: string
}

/** The full admin-managed tag catalogue, keyed by category. */
export interface TagCatalogue {
  department: AppTag[]
  location: AppTag[]
  community: AppTag[]
}

// ---------------------------------------------------------------------------
// Settings & Privacy — persisted as `profiles.user_settings` (JSONB)
// ---------------------------------------------------------------------------

/** Audience selector used for a post or a single profile field. */
export type AudienceVisibility = 'public' | 'friends' | 'only_me'

/** Facebook-style account privacy switch: open campus profile vs locked-down. */
export type AccountPrivacyMode = 'standard' | 'private'

/** Who may @tag you or comment on your posts. */
export type InteractionPermission = 'everyone' | 'friends'

/** Who may send you friend requests. */
export type FriendRequestPolicy = 'everyone' | 'same_university'

/** Who may slide into your DMs (KOKO Admin & Marketplace vendors always can). */
export type MessagePolicy = 'everyone' | 'friends'

/** Per-field visibility selectors for the Account information block. */
export interface AccountFieldVisibility {
  name: AudienceVisibility
  bio: AudienceVisibility
  quote: AudienceVisibility
  relationshipStatus: AudienceVisibility
  family: AudienceVisibility
  birthday: AudienceVisibility
  website: AudienceVisibility
  email: AudienceVisibility
  phone: AudienceVisibility
}

/** Section 1 — Account: personal information + password & security. */
export interface AccountSettings {
  // `bio` and `quote` live on `public.profiles` (columns bio / favorite_quote)
  // so a student's display bio is one source of truth editable from anywhere.
  relationshipStatus: string
  family: string
  birthday: string
  website: string
  phone: string
  visibility: AccountFieldVisibility
}

/** Section 2 — Privacy: account mode, posting defaults & interaction rules. */
export interface PrivacySettings {
  /** Quick toggle between an open "Standard Campus Profile" and a "Private Profile". */
  accountMode: AccountPrivacyMode
  /** Default audience applied to future posts in the composer. */
  defaultPostAudience: AudienceVisibility
  /** Default audience applied to future 24-hour stories. */
  storyAudience: AudienceVisibility
  /** Who can @mention / tag you in posts. */
  tagPermission: InteractionPermission
  /** Who can comment on your posts. */
  comments: InteractionPermission
  /** People you've blocked — they can't view, message or interact with you. */
  blockedUsers: string[]
}

/** Section 3 — Connecting on KOKO (how people find & contact you). */
export interface ConnectingSettings {
  friendRequests: FriendRequestPolicy
  messages: MessagePolicy
}

/** Notification toggles (in-app + push). */
export interface NotificationPrefs {
  likes: boolean
  comments: boolean
  mentions: boolean
  friendRequests: boolean
  marketplace: boolean
  challenges: boolean
}

/** Section 4 — Preferences: news feed, notifications, language & media. */
export interface PreferenceSettings {
  /** Departments/communities to surface first in the feed. */
  priorityDepartments: string[]
  /** Keywords hidden from the feed. */
  mutedKeywords: string[]
  /** People muted from the feed (handles or names). */
  mutedUsers: string[]
  notifications: NotificationPrefs
  language: string
  region: string
  /** Auto-play videos. */
  autoplay: boolean
  /** Compress media & save data. */
  dataSaver: boolean
}

/** The complete Settings & Privacy tree persisted as `profiles.user_settings`. */
export interface UserSettings {
  account: AccountSettings
  privacy: PrivacySettings
  connecting: ConnectingSettings
  preferences: PreferenceSettings
}

/** Metadata describing whether real Supabase credentials are wired up. */
export interface SupabaseStatus {
  configured: boolean
  missingKeys: string[]
}

/**
 * Live, admin-controlled app branding (stored in `app_settings`). Updates flow
 * to the splash screen, top nav, login screen and the anonymous Admin avatar.
 */
export interface AppBranding {
  /** Display name, default "KOKO". */
  appName: string
  /** Welcome tagline shown on the login screen. */
  tagline: string
  /** Custom logo URL; empty string means "use the default coral K mark". */
  logoUrl: string
  /** Official, editable bio shown on the anonymous KOKO Admin card/support. */
  adminBio: string
}

/** A single 24h story drop. */
export interface Story {
  id: string
  author: Author
  /** Supabase Storage URL for the story photo/video. */
  mediaUrl?: string
  mediaType: 'image' | 'video'
  caption: string
  createdAt: string
  /** ISO timestamp after which the story no longer draws the coral ring. */
  expiresAt: string
  /** True when the signed-in user authored this story. */
  mine: boolean
}

/** All of one author's live stories, grouped for the Stories bar and viewer. */
export interface StoryGroup {
  author: Author
  stories: Story[]
  /** True when the group contains a story the signed-in user hasn't viewed. */
  unseen: boolean
}

/** A row in the admin User Management & Analytics directory. */
export interface DirectoryUser {
  id: string
  author: Author
  email: string
  faculty: string
  department: string
  level: string
  /** Country of origin — drives the flag badge in the directory. */
  nationality?: string
  /** ISO-3166 alpha-2 code (e.g. "NG") used to render the flag emoji. */
  nationalityCode?: string
  /** The student's university (nationwide network). */
  university?: string
  /** Skill labels used for nationwide skill-discovery. */
  skills?: string[]
  avatarUrl?: string
  coverUrl?: string
  joinedAt: string
  /** Number of posts this student has authored. */
  postsCount: number
  /** Number of comments this student has made. */
  commentsCount: number
  /** Total likes received across this student's posts + comments. */
  likesCount: number
  /** Number of accepted friends this student has. */
  friendsCount: number
  /** Community-guideline strikes on the account. */
  strikesCount: number
  /** 10-stage verification: 0 = unverified, 1–5 = Blue Tier, 6–10 = Black Tier. */
  verificationStage: number
  /** Badge tier derived from `verificationStage`. */
  verificationTier: VerificationTier
  /** True for the premium (Black Tier) monetized badge. */
  isMonetizedBadge: boolean
  /** Feed-ranking weight (1.0 unverified → 5.0 at Stage 10). */
  boostMultiplier: number
}

/** One entry in the community-guideline strikes log. */
export interface StrikeLogEntry {
  id: string
  userId: string
  adminId: string | null
  reason: string
  createdAt: string
}
