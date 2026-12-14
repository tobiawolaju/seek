import { useSyncExternalStore } from 'react'

import {
  createDiscoverableItem,
  DISCOVERABLE_ITEMS,
  type DiscoverableCategory,
  type DiscoverableItem,
} from '@/features/discovery/data/discoverable-items'

/**
 * Single mutable source of truth for discoverable items (seeded from the
 * dummy JSON dataset). Screens subscribe via `useDiscoverableItems` and
 * mutate only through the actions below — all updates are immutable
 * (new array + new item object), so every mounted screen stays in sync:
 * saves, note replies/votes, claims, RSVPs, and redemptions reflect in
 * the map, My Engagements, wallet, and popups immediately.
 */

let items: DiscoverableItem[] = DISCOVERABLE_ITEMS
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return items
}

export function useDiscoverableItems(): DiscoverableItem[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function updateItem(id: string, updater: (item: DiscoverableItem) => DiscoverableItem) {
  let changed = false
  const next = items.map((item) => {
    if (item.id !== id) return item
    changed = true
    return updater(item)
  })
  if (changed) {
    items = next
    emit()
  }
}

/** Create a fresh item of one category near the map centre (saved, 0h ago). */
export function addItem(category: DiscoverableCategory) {
  items = [createDiscoverableItem(category), ...items]
  emit()
}

/** Save/unsave an item. Newly saved items jump to the top of the feed (0h ago). */
export function toggleSaved(id: string) {
  updateItem(id, (item) => ({ ...item, saved: !item.saved, savedAgoHours: item.saved ? item.savedAgoHours : 0 }))
}

/** Mark a GeoDrop claimed (GPS flow or confirmed marker scan). */
export function claimGeodrop(id: string) {
  updateItem(id, (item) =>
    item.category === 'geodrop'
      ? { ...item, badge: 'Claimed', metadata: { ...item.metadata, claimStatus: 'claimed' as const } }
      : item,
  )
}

/** Append a local reply to a note and bump its reply count. Empty text is ignored. */
export function addNoteReply(noteId: string, message: string) {
  const text = message.trim()
  if (!text) return
  updateItem(noteId, (item) => {
    if (item.category !== 'note') return item
    const count = (Number.parseInt(item.amountText, 10) || 0) + 1
    return {
      ...item,
      amountText: `${count} replies`,
      metadata: {
        ...item.metadata,
        replies: [
          ...item.metadata.replies,
          { id: `${noteId}-local-${Date.now()}`, author: 'You', message: text, timestampText: 'now' },
        ],
      },
    }
  })
}

/** Toggle the local user's vote on a note (switching sides moves the vote). */
export function voteOnNote(noteId: string, direction: 'up' | 'down') {
  updateItem(noteId, (item) => {
    if (item.category !== 'note') return item
    const meta = item.metadata
    let { upvotes, downvotes, userVote } = meta
    if (userVote === direction) {
      if (direction === 'up') upvotes -= 1
      else downvotes -= 1
      userVote = undefined
    } else {
      if (userVote === 'up') upvotes -= 1
      if (userVote === 'down') downvotes -= 1
      if (direction === 'up') upvotes += 1
      else downvotes += 1
      userVote = direction
    }
    return {
      ...item,
      metadata: { ...meta, upvotes: Math.max(upvotes, 0), downvotes: Math.max(downvotes, 0), userVote },
    }
  })
}

/** Dummy sponsored redemption. */
export function redeemSponsored(id: string) {
  updateItem(id, (item) =>
    item.category === 'sponsored' ? { ...item, metadata: { ...item.metadata, redeemed: true } } : item,
  )
}

/** Dummy opportunity application/RSVP. */
export function applyOpportunity(id: string) {
  updateItem(id, (item) =>
    item.category === 'opportunity' ? { ...item, metadata: { ...item.metadata, applied: true } } : item,
  )
}

/** Dummy Seek Points reward claim. */
export function claimSeekReward(id: string) {
  updateItem(id, (item) =>
    item.category === 'seek-points' ? { ...item, metadata: { ...item.metadata, rewardClaimed: true } } : item,
  )
}
