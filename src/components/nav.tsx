// ---------------------------------------------------------------------------
// KOKO — navigation configuration
// Shared by the desktop top bar, the mobile bottom tab bar and the ☰ drawer.
// ---------------------------------------------------------------------------
import {
  Bell,
  CalendarDays,
  Home,
  Library,
  MessageCircle,
  Moon,
  Settings,
  ShieldCheck,
  Smile,
  Store,
  Trophy,
  User as UserIcon,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

export type NavKey =
  | 'home'
  | 'challenge'
  | 'events'
  | 'memes'
  | 'friday'
  | 'vault'
  | 'groups'
  | 'marketplace'
  | 'profile'
  | 'friends'
  | 'messages'
  | 'notifications'
  | 'settings'
  | 'admin'

export interface NavItem {
  key: NavKey
  label: string
  icon: LucideIcon
}

/**
 * The Facebook-style mobile bottom tab bar: Home, Friends, Groups,
 * Marketplace, Notifications, Profile.
 */
export const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'friends', label: 'Friends', icon: Users },
  { key: 'groups', label: 'Groups', icon: UsersRound },
  { key: 'marketplace', label: 'Market', icon: Store },
  { key: 'notifications', label: 'Alerts', icon: Bell },
  { key: 'profile', label: 'Profile', icon: UserIcon },
]

/** The curated icon tabs shown in the centre of the desktop top bar. */
export const TOP_TABS: NavItem[] = [
  { key: 'home', label: 'Home Feed', icon: Home },
  { key: 'groups', label: 'Groups', icon: UsersRound },
  { key: 'marketplace', label: 'Marketplace', icon: Store },
  { key: 'challenge', label: 'Daily Challenge & Luck', icon: Trophy },
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'vault', label: 'Study Vault', icon: Library },
  { key: 'friday', label: 'Friday Night Tea Room', icon: Moon },
]

/** Every section shown inside the ☰ navigation drawer. */
export const DRAWER_ITEMS: NavItem[] = [
  { key: 'home', label: 'Home Feed', icon: Home },
  { key: 'friends', label: 'Friends', icon: Users },
  { key: 'groups', label: 'Groups', icon: UsersRound },
  { key: 'marketplace', label: 'Marketplace', icon: Store },
  { key: 'challenge', label: 'Daily Challenge & Luck', icon: Trophy },
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'memes', label: 'Memes', icon: Smile },
  { key: 'friday', label: 'Friday Night Tea Room', icon: Moon },
  { key: 'vault', label: 'Study Vault', icon: Library },
  { key: 'messages', label: 'Messages', icon: MessageCircle },
]

/** Account-level drawer entries (Settings + optional Admin Dashboard). */
export const DRAWER_ACCOUNT_ITEMS: NavItem[] = [
  { key: 'settings', label: 'Settings & Privacy', icon: Settings },
  { key: 'admin', label: 'Admin Dashboard', icon: ShieldCheck },
]
