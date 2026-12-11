// ---------------------------------------------------------------------------
// KOKO — static app configuration
// ---------------------------------------------------------------------------
// Everything here is *configuration*, not content: no posts, events, users or
// any other dummy rows. All real content lives in Supabase (see
// `src/lib/db.ts`) and renders as a warm empty state until it exists.
// ---------------------------------------------------------------------------

import type { AppBranding, FridayRoom, TagCatalogue, UserSettings } from '../types'

/** The recurring Friday Night Tea Room (content-free configuration). */
export const fridayRoom: FridayRoom = {
  id: 'friday-tea-room',
  title: 'Friday Night Tea Room 🔥☕',
  topic: 'Campus gist, rumours & hot takes — receipts only',
  host: 'KOKO Live · The whole campus, anonymously',
  description:
    '11:00 PM – 12:00 AM • No names. No filters. Drop the hottest campus gist, rumors, and receipts (photos & videos) before the room locks at midnight.',
}

/**
 * Default app branding. The Admin can override all three live from the
 * dashboard; an empty `logoUrl` renders the default coral "K" mark.
 */
export const DEFAULT_BRANDING: AppBranding = {
  appName: 'KOKO',
  tagline: 'The student community for your campus.',
  logoUrl: '/koko-logo.jpg',
  adminBio: 'Official KOKO admin account. Ask for help or send a question any time.',
}

/**
 * Default structured tags a student can attach to a post. The Admin can add,
 * rename or remove entries live from the dashboard; the catalogue is persisted
 * in `app_settings` under the `post_tags` key.
 */
export const DEFAULT_TAG_CATALOGUE: TagCatalogue = {
  department: [
    { id: 'dept-mathematics', group: 'department', label: 'Mathematics' },
    { id: 'dept-computer-science', group: 'department', label: 'Computer Science' },
    { id: 'dept-law', group: 'department', label: 'Law' },
    { id: 'dept-medicine', group: 'department', label: 'Medicine & Surgery' },
    { id: 'dept-economics', group: 'department', label: 'Economics' },
    { id: 'dept-accounting', group: 'department', label: 'Accounting' },
    { id: 'dept-political-science', group: 'department', label: 'Political Science' },
    { id: 'dept-mass-comm', group: 'department', label: 'Mass Communication' },
    { id: 'dept-english', group: 'department', label: 'English & Literary Studies' },
    { id: 'dept-microbiology', group: 'department', label: 'Microbiology' },
    { id: 'dept-biochemistry', group: 'department', label: 'Biochemistry' },
    { id: 'dept-physics', group: 'department', label: 'Physics' },
    { id: 'dept-chemistry', group: 'department', label: 'Chemistry' },
    { id: 'dept-statistics', group: 'department', label: 'Statistics' },
    { id: 'dept-business-admin', group: 'department', label: 'Business Administration' },
    { id: 'dept-public-admin', group: 'department', label: 'Public Administration' },
    { id: 'dept-sociology', group: 'department', label: 'Sociology' },
    { id: 'dept-psychology', group: 'department', label: 'Psychology' },
    { id: 'dept-agriculture', group: 'department', label: 'Agriculture' },
  ],
  location: [
    { id: 'loc-main-campus', group: 'location', label: 'Main Campus' },
    { id: 'loc-mini-campus', group: 'location', label: 'Mini Campus' },
    { id: 'loc-giri', group: 'location', label: 'Giri Campus' },
    { id: 'loc-main-library', group: 'location', label: 'Main Library' },
    { id: 'loc-faculty-of-science', group: 'location', label: 'Faculty of Science' },
    { id: 'loc-faculty-of-arts', group: 'location', label: 'Faculty of Arts' },
    { id: 'loc-faculty-of-law', group: 'location', label: 'Faculty of Law' },
    { id: 'loc-senate-building', group: 'location', label: 'Senate Building' },
    { id: 'loc-student-union', group: 'location', label: 'Student Union Building' },
    { id: 'loc-new-hostel', group: 'location', label: 'New Hostel' },
    { id: 'loc-female-hostel', group: 'location', label: 'Female Hostel' },
    { id: 'loc-male-hostel', group: 'location', label: 'Male Hostel' },
    { id: 'loc-cafeteria', group: 'location', label: 'Cafeteria' },
    { id: 'loc-cafe', group: 'location', label: 'Campus Cafe' },
    { id: 'loc-sports-complex', group: 'location', label: 'Sports Complex' },
    { id: 'loc-clinic', group: 'location', label: 'University Clinic' },
  ],
  community: [
    { id: 'com-study-buddies', group: 'community', label: 'Study Buddies' },
    { id: 'com-roommate-finder', group: 'community', label: 'Roommate Finder' },
    { id: 'com-lost-and-found', group: 'community', label: 'Lost & Found' },
    { id: 'com-hostel-roommates', group: 'community', label: 'Hostel & Roommates' },
    { id: 'com-football-fans', group: 'community', label: 'Football Fans' },
    { id: 'com-music-lovers', group: 'community', label: 'Music Lovers' },
    { id: 'com-anime-club', group: 'community', label: 'Anime Club' },
    { id: 'com-debate-society', group: 'community', label: 'Debate Society' },
    { id: 'com-entrepreneurship', group: 'community', label: 'Entrepreneurship' },
    { id: 'com-tech-coding', group: 'community', label: 'Tech & Coding' },
    { id: 'com-photography', group: 'community', label: 'Photography' },
    { id: 'com-fitness-gym', group: 'community', label: 'Fitness & Gym' },
    { id: 'com-campus-fashion', group: 'community', label: 'Campus Fashion' },
    { id: 'com-faith-fellowship', group: 'community', label: 'Faith Fellowship' },
  ],
}

// ---------------------------------------------------------------------------
// Facebook-style coloured / styled status cards
// ---------------------------------------------------------------------------

/** A selectable background style for a text-only status post. */
export interface PostStyle {
  key: string
  label: string
  /** Tailwind classes for the tall rounded card (background + text colour). */
  className: string
  /** Tailwind classes for the small circular swatch in the picker. */
  swatch: string
}

/**
 * The swatch rail shown under the post textarea: plain card, brand solids,
 * gradients and the subtle patterned cards. `plain` keeps the normal feed look.
 */
export const POST_STYLES: PostStyle[] = [
  { key: 'plain', label: 'Plain', className: '', swatch: 'bg-white ring-1 ring-inset ring-line' },
  { key: 'coral', label: 'Coral', className: 'bg-[#F25C43] text-white', swatch: 'bg-[#F25C43]' },
  { key: 'cocoa', label: 'Cocoa', className: 'bg-[#3B2316] text-cream', swatch: 'bg-[#3B2316]' },
  {
    key: 'sunset',
    label: 'Warm Sunset',
    className: 'bg-gradient-to-br from-[#FFB347] via-[#F25C43] to-[#B3341F] text-white',
    swatch: 'bg-gradient-to-br from-[#FFB347] via-[#F25C43] to-[#B3341F]',
  },
  {
    key: 'plum',
    label: 'Royal Plum',
    className: 'bg-gradient-to-br from-[#7B2FF7] via-[#5B2A86] to-[#2D1440] text-white',
    swatch: 'bg-gradient-to-br from-[#7B2FF7] via-[#5B2A86] to-[#2D1440]',
  },
  {
    key: 'slate',
    label: 'Midnight Slate',
    className: 'bg-gradient-to-br from-[#475569] via-[#334155] to-[#0F172A] text-white',
    swatch: 'bg-gradient-to-br from-[#475569] via-[#334155] to-[#0F172A]',
  },
  {
    key: 'emerald',
    label: 'Forest Emerald',
    className: 'bg-gradient-to-br from-[#10B981] via-[#0E7C5A] to-[#064E3B] text-white',
    swatch: 'bg-gradient-to-br from-[#10B981] via-[#0E7C5A] to-[#064E3B]',
  },
  {
    key: 'sparkle',
    label: 'Sparkle',
    className: 'bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#F25C43] text-[#3B2316]',
    swatch: 'bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#F25C43]',
  },
  {
    key: 'geometric',
    label: 'Geometric',
    className:
      'bg-[#3B2316] text-cream bg-[radial-gradient(circle_at_1px_1px,rgba(250,246,240,0.35)_1px,transparent_0)] bg-[length:16px_16px]',
    swatch:
      'bg-[#3B2316] bg-[radial-gradient(circle_at_1px_1px,rgba(250,246,240,0.4)_1px,transparent_0)] bg-[length:6px_6px]',
  },
]

/** The Tailwind class string for a stored `background_style` key, or null for plain. */
export function postStyleClass(key?: string | null): string | null {
  if (!key || key === 'plain') return null
  return POST_STYLES.find((s) => s.key === key)?.className ?? null
}

// ---------------------------------------------------------------------------
// Default Settings & Privacy tree
// ---------------------------------------------------------------------------

/** Out-of-the-box Settings & Privacy values (merged over `profiles.user_settings`). */
export const DEFAULT_USER_SETTINGS: UserSettings = {
  account: {
    relationshipStatus: '',
    family: '',
    birthday: '',
    website: '',
    phone: '',
    visibility: {
      name: 'public',
      bio: 'friends',
      quote: 'friends',
      relationshipStatus: 'friends',
      family: 'friends',
      birthday: 'friends',
      website: 'public',
      email: 'only_me',
      phone: 'only_me',
    },
  },
  privacy: {
    accountMode: 'standard',
    defaultPostAudience: 'public',
    storyAudience: 'public',
    tagPermission: 'everyone',
    comments: 'everyone',
    blockedUsers: [],
  },
  connecting: {
    friendRequests: 'everyone',
    messages: 'friends',
  },
  preferences: {
    priorityDepartments: [],
    mutedKeywords: [],
    mutedUsers: [],
    notifications: {
      likes: true,
      comments: true,
      mentions: true,
      friendRequests: true,
      marketplace: true,
      challenges: true,
    },
    language: 'English (UK)',
    region: 'Nigeria',
    autoplay: true,
    dataSaver: false,
  },
}

/** A recursive partial used for merging sparse settings patches. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (infer U)[]
    ? U[]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K]
}

/**
 * Deep-merge a sparse settings patch over the defaults, so a stored
 * `user_settings` blob that predates new keys still resolves cleanly.
 */
export function mergeUserSettings(base: UserSettings, patch?: DeepPartial<UserSettings> | null): UserSettings {
  const p = patch ?? {}
  return {
    account: {
      ...base.account,
      ...p.account,
      visibility: { ...base.account.visibility, ...p.account?.visibility },
    },
    privacy: { ...base.privacy, ...p.privacy },
    connecting: { ...base.connecting, ...p.connecting },
    preferences: {
      ...base.preferences,
      ...p.preferences,
      notifications: {
        ...base.preferences.notifications,
        ...p.preferences?.notifications,
      },
    },
  }
}

// ---------------------------------------------------------------------------
// 10-stage verification badges (Stages 1–5 Blue Tier · Stages 6–10 Black Tier)
// ---------------------------------------------------------------------------

/**
 * One verification stage and the milestones a student must hit to qualify via
 * the "earned consistency" path (the paid path skips these once the tier is
 * paid for). Stages are cumulative — a Stage N badge needs at least the
 * Stage N thresholds.
 */
export interface VerificationStageConfig {
  stage: number
  tier: 'blue' | 'black'
  /** Short label, e.g. "Blue 3" or, at Stage 10, "KOKO Icon". */
  label: string
  /** Feed/discovery boost weight (1.1 at Stage 1 → 5.0 at Stage 10). */
  boost: number
  /** Consistency & influencer milestones for the earned path. */
  requirements: {
    accountDays: number
    posts: number
    comments: number
    likes: number
    friends: number
  }
}

/**
 * Blue/Black tier pricing plus the tunable 10-stage milestones. Admins rewrite
 * this live from the dashboard (persisted in `app_settings.verification_config`);
 * an empty stored value falls back to these defaults.
 */
export interface VerificationConfig {
  currency: string
  bluePrice: number
  blackPrice: number
  /** Bank/transfer note shown to the student before they pay. */
  paymentNote: string
  stages: VerificationStageConfig[]
}

/** Default Blue/Black pricing + per-stage milestones. */
export const DEFAULT_VERIFICATION_CONFIG: VerificationConfig = {
  currency: 'NGN',
  bluePrice: 2000,
  blackPrice: 15000,
  paymentNote:
    'Transfer to the official KOKO account and attach your payment receipt. Badges are granted only after the admin team verifies your payment or milestones.',
  stages: [
    { stage: 1, tier: 'blue', label: 'Blue 1', boost: 1.1, requirements: { accountDays: 0, posts: 1, comments: 5, likes: 10, friends: 1 } },
    { stage: 2, tier: 'blue', label: 'Blue 2', boost: 1.4, requirements: { accountDays: 7, posts: 3, comments: 15, likes: 40, friends: 3 } },
    { stage: 3, tier: 'blue', label: 'Blue 3', boost: 1.7, requirements: { accountDays: 14, posts: 6, comments: 30, likes: 100, friends: 8 } },
    { stage: 4, tier: 'blue', label: 'Blue 4', boost: 2.0, requirements: { accountDays: 30, posts: 12, comments: 60, likes: 250, friends: 15 } },
    { stage: 5, tier: 'blue', label: 'Blue 5', boost: 2.3, requirements: { accountDays: 45, posts: 20, comments: 100, likes: 500, friends: 25 } },
    { stage: 6, tier: 'black', label: 'Black 6', boost: 2.8, requirements: { accountDays: 60, posts: 35, comments: 180, likes: 1000, friends: 40 } },
    { stage: 7, tier: 'black', label: 'Black 7', boost: 3.3, requirements: { accountDays: 90, posts: 55, comments: 300, likes: 2000, friends: 60 } },
    { stage: 8, tier: 'black', label: 'Black 8', boost: 3.9, requirements: { accountDays: 120, posts: 90, comments: 500, likes: 4000, friends: 90 } },
    { stage: 9, tier: 'black', label: 'Black 9', boost: 4.4, requirements: { accountDays: 180, posts: 140, comments: 800, likes: 8000, friends: 130 } },
    { stage: 10, tier: 'black', label: 'KOKO Icon', boost: 5.0, requirements: { accountDays: 240, posts: 220, comments: 1200, likes: 15000, friends: 200 } },
  ],
}

/** Tier implied by a stage: 0 → none, 1–5 → blue, 6–10 → black. */
export function tierForStage(stage?: number | null): 'none' | 'blue' | 'black' {
  const s = stage ?? 0
  if (s >= 6) return 'black'
  if (s >= 1) return 'blue'
  return 'none'
}

/** Feed-boost weight for a stage (mirrors the SQL `boost_for_stage`). */
export function boostForStage(stage?: number | null): number {
  const s = Math.max(0, Math.min(10, stage ?? 0))
  return DEFAULT_VERIFICATION_CONFIG.stages[s - 1]?.boost ?? 1.0
}

/** The config entry for a stage, or undefined for Stage 0. */
export function stageConfig(
  config: VerificationConfig,
  stage?: number | null,
): VerificationStageConfig | undefined {
  if (!stage || stage < 1) return undefined
  return config.stages.find((s) => s.stage === stage)
}

/** Price for a tier (Blue or Black) from the config. */
export function tierPrice(config: VerificationConfig, tier: 'blue' | 'black'): number {
  return tier === 'black' ? config.blackPrice : config.bluePrice
}

/**
 * Merge a sparse admin-saved `verification_config` patch over the defaults.
 * Stage entries are matched by `stage` number so a partial blob (e.g. only
 * prices) still resolves to a complete 10-stage config.
 */
export function mergeVerificationConfig(
  base: VerificationConfig,
  patch?: DeepPartial<VerificationConfig> | null,
): VerificationConfig {
  if (!patch) return base
  const stages = base.stages.map((stage) => {
    const p = patch.stages?.find((s) => s?.stage === stage.stage)
    if (!p) return stage
    return {
      ...stage,
      ...p,
      stage: stage.stage,
      tier: stage.tier,
      requirements: { ...stage.requirements, ...p.requirements },
    } as VerificationStageConfig
  })
  return {
    currency: patch.currency ?? base.currency,
    bluePrice: patch.bluePrice ?? base.bluePrice,
    blackPrice: patch.blackPrice ?? base.blackPrice,
    paymentNote: patch.paymentNote ?? base.paymentNote,
    stages,
  }
}

