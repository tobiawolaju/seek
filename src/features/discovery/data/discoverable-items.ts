/**
 * Unified discoverable-object model for GeoDrop — single source of truth.
 *
 * GeoDrop is a location-aware discovery platform for the Solana ecosystem:
 * people open it to discover what is happening around them, what they can
 * collect, what they can participate in, and what is worth knowing. AR is
 * one way of experiencing content, not the entire product, and this is not
 * a conventional social network — the wallet is the identity, the map and
 * discovery feed are the product.
 *
 * All six content types are different kinds of discoverable objects in one
 * system (one feed, one map), not six separate apps. Every object shares
 * the base fields below and carries category-specific `metadata` in a
 * discriminated union, so adding a new item is adding one JSON object —
 * its marker, list entry, and popup appear automatically.
 *
 * Public records follow the permanent Firebase schema (`DiscoverableRecord`:
 * actual `location` coordinates, complete wallet addresses, numeric
 * timestamps, no user state). The bundled demo copy in
 * `discoverable-items.json` is the explicit dev-mode source only; live,
 * mutable per-user state (saved/votes/local replies) lives in
 * `discoverable-store.ts` and is merged onto records at read time.
 */

import demoItemsJson from './discoverable-items.json'

export type DiscoverableCategory =
  'spend-spot' | 'geodrop' | 'seek-points' | 'note' | 'sponsored' | 'discovery' | 'opportunity'

export type SpendSpotMetadata = {
  description: string
  venueType: string
}

/**
 * CoinGecko enrichment for spend-spot/geodrop records. Seed values are
 * deterministic demo intel; live values refresh from the server proxy's
 * deterministic `/api/token-intel` endpoint (see `use-token-intel.ts`).
 */
export type TokenIntel = {
  coingeckoId: string
  mintAddress: string
  ticker: string
  acceptedFor?: string[]
  buildingName?: string
  indoorFloor?: string
  coingeckoSummary?: string
  starRating?: number
  auditScore?: number
  recyclingRisk?: string
  livePriceUsd?: number
  priceChange24h?: number
}

export type GeodropClaimStatus = 'available' | 'claimed' | 'locked' | 'expired'

export type GeodropMetadata = {
  kind: 'gps' | 'qr-marker'
  creatorWallet: string
  claimStatus: GeodropClaimStatus
  expiresText?: string
  unlockText?: string
}

export type SeekPointsMetadata = {
  points: number
  level: number
  progress: number
  streakDays?: number
  discoveries?: number
  contributions?: number
  bonusText?: string
  rewardClaimed?: boolean
}

export type NoteReply = {
  id: string
  /** Complete wallet address of the author (never truncated in storage). */
  authorWallet: string
  message: string
  timestampText: string
  votes?: number
  /** Unix ms (or Firebase server timestamp once migrated). */
  createdAt?: number
  updatedAt?: number
}

export type NoteMetadata = {
  /** Complete wallet address of the note author (never truncated in storage). */
  authorWallet: string
  location: string
  postedAgoText: string
  expiresText: string
  upvotes: number
  downvotes: number
  userVote?: 'up' | 'down'
  replies: NoteReply[]
}

export type SponsoredMetadata = {
  sponsor: string
  offer: string
  description: string
  availability: string
  expiresText: string
  ctaLabel: string
  terms?: string
  redeemed?: boolean
}

export type DiscoveryMetadata =
  | {
      subtype: 'token'
      ticker: string
      priceText: string
      changeText: string
      marketInfo: string
      source: string
      timestampText: string
    }
  | {
      subtype: 'info'
      explanation: string
      source: string
      timestampText: string
    }

export type OpportunityMetadata = {
  kind: 'job' | 'hackathon' | 'bounty' | 'meetup' | 'grant'
  organizer: string
  rewardText: string
  deadlineText: string
  locationText: string
  remote: boolean
  description: string
  eligibility?: string
  requirements?: string[]
  actionLabel: string
  applied?: boolean
}

/** Actual geographic coordinates (the permanent location schema). */
export type GeoLocation = {
  latitude: number
  longitude: number
}

/** Lagos dummy map centre the seed offsets were converted against. */
export const MAP_CENTRE: GeoLocation = { latitude: 6.5244, longitude: 3.3792 }

export type DiscoverableStatus = 'published' | 'archived'

/**
 * Permanent public record shape — exactly what Firebase Realtime Database
 * stores under `/discoverables/{itemId}`. Contains NO user-specific state
 * (saved/votes live under `/users/{walletAddress}/…`). Wallets are complete
 * addresses; truncation happens only in the presentation layer
 * (`truncateWallet`). Timestamps are Unix milliseconds (Firebase server
 * timestamps resolve to the same numeric shape).
 */
type DiscoverableRecordBase = {
  id: string
  title: string
  /** Secondary line: location, distance/time, creator wallet, status. */
  subtitle: string
  /** Short status chip, e.g. 'Expires 2h', 'Claimed', 'Fact', 'On-chain'. */
  badge?: string
  /** Primary figure text: '0.25 SOL' | '1,240 pts' | '12 replies' | '$50K'. */
  amountText: string
  /** Secondary figure text: USD value | deadline | expiry | level. */
  valueText: string
  /** Ticker/letters for avatar fallback and image-less token markers. */
  glyph: string
  /** CoinGecko image URL for token-flavoured items, when available. */
  image?: string
  /** CoinGecko token intel (spend-spot + geodrop records). */
  tokenIntel?: TokenIntel
  /** Actual coordinates on the map. */
  location: GeoLocation
  /** Complete wallet address of the creator (never truncated in storage). */
  creatorWallet: string
  /** Unix ms creation time. */
  createdAt: number
  /** Unix ms last-update time. */
  updatedAt: number
  /** Unix ms expiry, when the record expires. */
  expiresAt?: number
  status: DiscoverableStatus
}

/** Public Firebase record (one category's metadata union). */
export type DiscoverableRecord = DiscoverableRecordBase &
  (
    | { category: 'spend-spot'; metadata: SpendSpotMetadata }
    | { category: 'geodrop'; metadata: GeodropMetadata }
    | { category: 'seek-points'; metadata: SeekPointsMetadata }
    | { category: 'note'; metadata: NoteMetadata }
    | { category: 'sponsored'; metadata: SponsoredMetadata }
    | { category: 'discovery'; metadata: DiscoveryMetadata }
    | { category: 'opportunity'; metadata: OpportunityMetadata }
  )

/**
 * UI-facing item: a public record plus derived presentation fields —
 * map offsets (from `location` vs the map centre) and the current user's
 * saved state (from `/users/{walletAddress}/savedItems/{itemId}.savedAt`).
 * Components keep consuming this shape unchanged.
 */
type DiscoverableUiBase = DiscoverableRecordBase & {
  /** Derived: `location.latitude - MAP_CENTRE.latitude` (map placement). */
  latOffset: number
  /** Derived: `location.longitude - MAP_CENTRE.longitude` (map placement). */
  lngOffset: number
  /** Whether the item appears in My Engagements (bookmarks) for this user. */
  saved: boolean
  /** Hours since the item was saved; drives the chronological feed order. */
  savedAgoHours?: number
}

export type DiscoverableItem = DiscoverableUiBase &
  (
    | { category: 'spend-spot'; metadata: SpendSpotMetadata }
    | { category: 'geodrop'; metadata: GeodropMetadata }
    | { category: 'seek-points'; metadata: SeekPointsMetadata }
    | { category: 'note'; metadata: NoteMetadata }
    | { category: 'sponsored'; metadata: SponsoredMetadata }
    | { category: 'discovery'; metadata: DiscoveryMetadata }
    | { category: 'opportunity'; metadata: OpportunityMetadata }
  )

/** Per-user interaction state merged onto a public record for display. */
export type DiscoverableUserState = {
  /** Unix ms when the current user saved the item (absent = not saved). */
  savedAt?: number
}

/** Derive the UI item (offsets + saved state) from a public record. */
export function toDiscoverableItem(
  record: DiscoverableRecord,
  userState: DiscoverableUserState = {},
): DiscoverableItem {
  const savedAgoHours =
    userState.savedAt !== undefined ? Math.max(0, (Date.now() - userState.savedAt) / 3_600_000) : undefined
  return {
    ...record,
    latOffset: record.location.latitude - MAP_CENTRE.latitude,
    lngOffset: record.location.longitude - MAP_CENTRE.longitude,
    saved: userState.savedAt !== undefined,
    savedAgoHours,
  } as unknown as DiscoverableItem
}

/** Presentation-only wallet shortening: `7xKz…9fQm`. Storage always keeps full addresses. */
export function truncateWallet(address: string): string {
  if (address === 'You' || address.length <= 10) return address
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}

/**
 * Map/AR pivot: only spend-spot, geodrop, and note pins are seeded/shown.
 * Legacy categories remain in the type unions + popups for backward
 * compatibility with existing Firebase records, but are not in the seed
 * and not offered as filters. Seek Points is a per-user stat
 * (`/users/{wallet}/seekPoints`), not a pin.
 */
export const DISCOVERY_CATEGORY_ORDER: DiscoverableCategory[] = ['spend-spot', 'geodrop', 'seek-points', 'note']

/** Centralized category configuration: label, tint, glyph, and icon name
 *  (MaterialIcons glyph for list/sheet avatars; map markers use their own
 *  inline SVG artwork keyed by the same category). */
export const DISCOVERY_CATEGORIES: Record<
  DiscoverableCategory,
  { glyph: string; icon: string; label: string; tint: string }
> = {
  'spend-spot': { glyph: 'SS', icon: 'local-cafe', label: 'Spend Spots', tint: '#F59E0B' },
  geodrop: { glyph: 'GD', icon: 'monetization-on', label: 'GeoDrops', tint: '#14F195' },
  'seek-points': { glyph: 'SP', icon: 'star', label: 'Seek Points', tint: '#AB9FFF' },
  note: { glyph: 'NT', icon: 'forum', label: 'Notes', tint: '#9333EA' },
  sponsored: { glyph: 'AD', icon: 'campaign', label: 'Sponsored', tint: '#FB923C' },
  discovery: { glyph: 'DS', icon: 'bolt', label: 'Discoveries', tint: '#38BDF8' },
  opportunity: { glyph: 'OP', icon: 'work-outline', label: 'Opportunities', tint: '#F472B6' },
}

/** Default titles/figures for a freshly created item of each category. */
const CREATION_DEFAULTS: Record<
  DiscoverableCategory,
  { amountText: string; badge?: string; title: string; valueText: string }
> = {
  'spend-spot': { amountText: 'Pay here', badge: 'Spend SOL', title: 'New spend spot', valueText: 'SOL accepted' },
  geodrop: { amountText: '0.01 SOL', badge: 'New', title: 'New GeoDrop drop', valueText: '$1.52' },
  'seek-points': { amountText: '+25 pts', title: 'Seek Points spot', valueText: 'Level 1' },
  note: { amountText: '0 replies', title: 'New note', valueText: '7d left' },
  sponsored: { amountText: 'New offer', badge: 'New', title: 'Sponsored spot', valueText: 'Limited' },
  discovery: { amountText: 'Just now', badge: 'New', title: 'New discovery', valueText: 'New' },
  opportunity: { amountText: 'Reward TBD', badge: 'New', title: 'New opportunity', valueText: 'Open' },
}

/**
 * Build a freshly created public record near the map centre for one
 * category. `creatorWallet` is the interim 'You' placeholder until a
 * wallet session is wired in — Firebase writes must use the verified
 * wallet address (see firebase-auth-service) as creatorWallet/uid.
 */
export function createDiscoverableItem(category: DiscoverableCategory): DiscoverableRecord {
  const defaults = CREATION_DEFAULTS[category]
  const now = Date.now()
  const base: DiscoverableRecordBase = {
    amountText: defaults.amountText,
    badge: defaults.badge,
    createdAt: now,
    creatorWallet: 'You',
    glyph: DISCOVERY_CATEGORIES[category].glyph,
    id: `custom-${category}-${now}`,
    location: {
      latitude: MAP_CENTRE.latitude + (Math.random() - 0.5) * 0.004,
      longitude: MAP_CENTRE.longitude + (Math.random() - 0.5) * 0.004,
    },
    status: 'published',
    subtitle: 'Near you · just added',
    title: defaults.title,
    updatedAt: now,
    valueText: defaults.valueText,
  }

  switch (category) {
    case 'spend-spot':
      return {
        ...base,
        category,
        metadata: { description: 'A new spend spot near you.', venueType: 'Venue' },
        tokenIntel: {
          acceptedFor: ['Goods & Services'],
          auditScore: 96,
          buildingName: 'New spend spot',
          coingeckoId: 'solana',
          coingeckoSummary: 'Layer-1 high-throughput smart contract network used for fast consumer payments and DeFi.',
          indoorFloor: 'Ground Floor',
          livePriceUsd: 152.4,
          mintAddress: 'So11111111111111111111111111111111111111112',
          recyclingRisk: 'Low · Organic',
          starRating: 4.9,
          ticker: 'SOL',
        },
      }
    case 'geodrop':
      return {
        ...base,
        category,
        metadata: {
          claimStatus: 'available',
          creatorWallet: 'You',
          expiresText: 'Expires in 7d',
          kind: 'gps',
          unlockText: 'Open to claim',
        },
      }
    case 'seek-points':
      return {
        ...base,
        category,
        metadata: {
          bonusText: '+5 bonus for first discovery',
          contributions: 0,
          discoveries: 0,
          level: 1,
          points: 25,
          progress: 0,
          streakDays: 0,
        },
      }
    case 'note':
      return {
        ...base,
        category,
        metadata: {
          authorWallet: 'You',
          downvotes: 0,
          expiresText: '7d left',
          location: 'Near you',
          postedAgoText: 'just now',
          replies: [],
          upvotes: 0,
        },
      }
    case 'sponsored':
      return {
        ...base,
        category,
        metadata: {
          availability: 'Limited spots',
          ctaLabel: 'Claim offer',
          description: 'A new sponsored spot near you.',
          expiresText: '7d left',
          offer: 'New offer',
          sponsor: 'You',
        },
      }
    case 'discovery':
      return {
        ...base,
        category,
        metadata: {
          explanation: 'A new discovery near you.',
          source: 'You',
          subtype: 'info',
          timestampText: 'just now',
        },
      }
    case 'opportunity':
      return {
        ...base,
        category,
        metadata: {
          actionLabel: 'Apply',
          deadlineText: 'Open',
          description: 'A new opportunity near you.',
          kind: 'bounty',
          locationText: 'Near you',
          organizer: 'You',
          remote: false,
          rewardText: 'Reward TBD',
        },
      }
  }
}

/** Human "saved … ago" label for the My Engagements feed. */
export function formatSavedAgo(savedAgoHours: number): string {
  if (savedAgoHours < 1) return 'just now'
  if (savedAgoHours < 24) return `${Math.floor(savedAgoHours)}h ago`
  const days = Math.floor(savedAgoHours / 24)
  return days === 1 ? '1d ago' : `${days}d ago`
}

/**
 * Demo records (upgraded schema), loaded from `discoverable-items.json` —
 * 21 public records in exactly the shape Firebase `/discoverables` serves.
 * This bundled copy is ONLY the explicit dev-mode source
 * (`discoverable-data-source.ts`); when `EXPO_PUBLIC_FIREBASE_DATABASE_URL`
 * is set, the store subscribes to RTDB instead and this import is unused.
 */
export const DISCOVERABLE_ITEMS: DiscoverableRecord[] = demoItemsJson as unknown as DiscoverableRecord[]

/**
 * @deprecated Saved state is user-specific now (`/users/{wallet}/savedItems`),
 * so no record is inherently bookmarked. Kept empty for API compatibility;
 * use the store's derived items for the live bookmarks.
 */
export const BOOKMARKED_ITEMS: DiscoverableRecord[] = []

/** Category + free-text predicate shared by the Map/Engagements filters. */
export function matchesDiscoverableFilter(
  item: DiscoverableItem,
  category: DiscoverableCategory | 'all',
  query: string,
): boolean {
  if (category !== 'all' && item.category !== category) return false
  const normalized = query.trim().toLowerCase()
  if (!normalized) return true
  const haystack = `${item.title} ${item.subtitle} ${item.amountText} ${item.category}`.toLowerCase()
  return haystack.includes(normalized)
}
