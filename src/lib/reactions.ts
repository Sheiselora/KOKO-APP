// ---------------------------------------------------------------------------
// Coco — reaction definitions
// ---------------------------------------------------------------------------
import type { ReactionType, TeaReaction } from '../types'

export interface ReactionDef<T extends string = string> {
  key: T
  emoji: string
  label: string
}

/** The six supported multi-emoji reactions used on the main feed, in order. */
export const REACTIONS: ReactionDef<ReactionType>[] = [
  { key: 'love', emoji: '❤️', label: 'Love' },
  { key: 'laugh', emoji: '😂', label: 'Laugh' },
  { key: 'like', emoji: '👍', label: 'Like' },
  { key: 'shock', emoji: '😲', label: 'Shock' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'dislike', emoji: '👎', label: 'Dislike' },
]

/** The tea/drama-focused reactions used on anonymous Friday Night drops. */
export const TEA_REACTIONS: ReactionDef<TeaReaction>[] = [
  { key: 'tea', emoji: '☕', label: 'Tea' },
  { key: 'hot', emoji: '🔥', label: 'Hot' },
  { key: 'dead', emoji: '😂', label: 'Dead' },
  { key: 'shocked', emoji: '😲', label: 'Shocked' },
  { key: 'savage', emoji: '💀', label: 'Savage' },
  { key: 'cap', emoji: '👎', label: 'Cap' },
]

/** Sum every reaction counter on an item. */
export function totalReactions(reactions: Record<string, number>): number {
  return Object.values(reactions).reduce((sum, n) => sum + n, 0)
}
