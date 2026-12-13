/**
 * Unified discoverable-object model for GeoDrop.
 *
 * GeoDrop is a location-aware discovery platform for the Solana ecosystem:
 * people open it to discover what is happening around them, what they can
 * collect, what they can participate in, and what is worth knowing. AR is
 * one way of experiencing content, not the entire product, and this is not
 * a conventional social network — the wallet is the identity, the map and
 * discovery feed are the product.
 *
 * All six content types are different kinds of discoverable objects in one
 * system (one feed, one map), not six separate apps:
 *  1. GeoDrops          — physical token drops (GPS/marker, time-locked)
 *  2. Seek Points        — GeoDrop-native, off-chain reward points
 *  3. Notes              — public location notes and comments (wallet-attributed)
 *  4. Sponsored          — promoted content, always visibly labelled
 *  5. Discoveries        — Solana facts, market info, on-chain activity
 *  6. Opportunities      — jobs, hackathons, bounties, grants, meetups
 *
 * Rendered layouts are heterogeneous per category (see
 * `DiscoverableItemRow`): tokens get coin-icon rows, notes render like
 * tweets, points show progress, sponsored reads as an ad unit, discoveries
 * as news, opportunities as job cards.
 *
 * The items below are dummy content for the Bookmarks page and the Map tab.
 * `saved` marks the bookmarked subset; `savedAgoHours` orders the mixed,
 * chronological Bookmarks feed. Lat/lng offsets are relative to the map's
 * centre coordinate.
 */

export type DiscoverableCategory = 'geodrop' | 'seek-points' | 'note' | 'sponsored' | 'discovery' | 'opportunity'

export type DiscoverableItem = {
  id: string
  category: DiscoverableCategory
  title: string
  /** Secondary line: location, distance/time, creator wallet, status. */
  subtitle: string
  /** Short status chip, e.g. 'Expires 2h', 'Claimed', 'Sponsored'. */
  badge?: string
  /** Right-side primary text (token amount, points, reward…). */
  amountText: string
  /** Right-side secondary text (USD value, deadline, expiry…). */
  valueText: string
  /** Two-letter glyph shown in the tinted circle when there is no image. */
  glyph: string
  /** CoinGecko image URL for token-flavoured items, when available. */
  image?: string
  /** Offset from the map centre, in degrees. */
  latOffset: number
  lngOffset: number
  /** Whether the item appears on the Bookmarks page. */
  saved: boolean
  /** Hours since the item was bookmarked; drives chronological feed order. */
  savedAgoHours?: number
  /** Note author (truncated wallet) for tweet-style rendering. */
  author?: string
  /** Note upvote count (tweet-style actions). */
  upvotes?: string
  /** Note downvote count (tweet-style actions). */
  downvotes?: string
  /** Seek Points level-progress fraction (0–1) rendered as a progress bar. */
  progress?: number
}

export const DISCOVERY_CATEGORY_ORDER: DiscoverableCategory[] = [
  'geodrop',
  'seek-points',
  'note',
  'sponsored',
  'discovery',
  'opportunity',
]

export const DISCOVERY_CATEGORIES: Record<DiscoverableCategory, { glyph: string; label: string; tint: string }> = {
  geodrop: { glyph: 'GD', label: 'GeoDrops', tint: '#14F195' },
  'seek-points': { glyph: 'SP', label: 'Seek Points', tint: '#AB9FFF' },
  note: { glyph: 'NT', label: 'Notes', tint: '#9333EA' },
  sponsored: { glyph: 'AD', label: 'Sponsored', tint: '#FB923C' },
  discovery: { glyph: 'DS', label: 'Discoveries', tint: '#38BDF8' },
  opportunity: { glyph: 'OP', label: 'Opportunities', tint: '#F472B6' },
}

/** Human "saved … ago" label for the Bookmarks feed. */
export function formatSavedAgo(savedAgoHours: number): string {
  if (savedAgoHours < 1) return 'just now'
  if (savedAgoHours < 24) return `${Math.floor(savedAgoHours)}h ago`
  const days = Math.floor(savedAgoHours / 24)
  return days === 1 ? '1d ago' : `${days}d ago`
}

const SOL_IMAGE = 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756'
const BONK_IMAGE = 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587'
const JUP_IMAGE = 'https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489'
const POPCAT_IMAGE = 'https://coin-images.coingecko.com/coins/images/33760/large/image.jpg?1702964227'

export const DISCOVERABLE_ITEMS: DiscoverableItem[] = [
  // ── 1. GeoDrops — physical token drops ────────────────────────────────
  {
    id: 'geodrop-sol-lekki',
    category: 'geodrop',
    title: '0.25 SOL drop — Lekki Phase 1 park',
    subtitle: 'GPS drop · 320 m away · by 7xKz…9fQm',
    badge: 'Expires 2h',
    amountText: '0.25 SOL',
    valueText: '$38.10',
    glyph: 'SOL',
    image: SOL_IMAGE,
    latOffset: 0.0016,
    lngOffset: 0.0011,
    saved: true,
    savedAgoHours: 5,
  },
  {
    id: 'geodrop-bonk-marker',
    category: 'geodrop',
    title: '120K BONK — Admiralty Way marker',
    subtitle: 'Marker drop · scan the QR to claim · by 3mPq…8xTe',
    badge: 'Marker',
    amountText: '120K BONK',
    valueText: '$2.24',
    glyph: 'BONK',
    image: BONK_IMAGE,
    latOffset: -0.0012,
    lngOffset: 0.0018,
    saved: true,
    savedAgoHours: 26,
  },
  {
    id: 'geodrop-jup-claimed',
    category: 'geodrop',
    title: '2,500 JUP — Victoria Island café corner',
    subtitle: 'Claimed by 9Zx…4kLp · 12 min ago',
    badge: 'Claimed',
    amountText: '2,500 JUP',
    valueText: '$512.50',
    glyph: 'JUP',
    image: JUP_IMAGE,
    latOffset: -0.0018,
    lngOffset: -0.0011,
    saved: false,
  },
  {
    id: 'geodrop-usdc-locked',
    category: 'geodrop',
    title: '50 USDC — Ikoyi waterfront steps',
    subtitle: 'Time-locked · unlocks today 18:00 · by F7aB…2cD9',
    badge: 'Locked',
    amountText: '50 USDC',
    valueText: '$50.00',
    glyph: 'US',
    latOffset: 0.0028,
    lngOffset: -0.0024,
    saved: true,
    savedAgoHours: 50,
  },
  // ── 2. Seek Points — GeoDrop-native, off-chain ────────────────────────
  {
    id: 'seek-points-balance',
    category: 'seek-points',
    title: 'Seek Points balance',
    subtitle: '14 discoveries · 6 contributions · off-chain',
    amountText: '1,240 pts',
    valueText: 'Level 3',
    glyph: 'SP',
    latOffset: 0.0004,
    lngOffset: -0.0006,
    saved: true,
    savedAgoHours: 120,
    progress: 0.62,
  },
  {
    id: 'seek-points-streak',
    category: 'seek-points',
    title: 'Discovery streak bonus — Lekki',
    subtitle: '5 drops found this week in the Lekki area',
    amountText: '+150 pts',
    valueText: 'Ends Sun',
    glyph: 'SP',
    latOffset: -0.0031,
    lngOffset: 0.0026,
    saved: true,
    savedAgoHours: 3,
    progress: 0.83,
  },
  {
    id: 'seek-points-first-drop',
    category: 'seek-points',
    title: 'First-drop bonus — Victoria Island',
    subtitle: 'Claim your first GeoDrop in a new district',
    amountText: '+100 pts',
    valueText: 'New',
    glyph: 'SP',
    latOffset: 0.0034,
    lngOffset: 0.0031,
    saved: false,
  },
  // ── 3. Notes — location messages & comments (tweet-style) ─────────────
  {
    id: 'note-suya-spot',
    category: 'note',
    title: '“Best suya spot by the bridge — near the marina steps.”',
    subtitle: 'Marina waterfront',
    author: '8Hd…3mZk',
    amountText: '12 replies',
    upvotes: '19',
    downvotes: '2',
    valueText: '7d left',
    glyph: 'NT',
    latOffset: 0.0021,
    lngOffset: 0.0029,
    saved: true,
    savedAgoHours: 72,
  },
  {
    id: 'note-drop-comment',
    category: 'note',
    title: '“Still here as of 09:40 — bring a friend.”',
    subtitle: 'On the SOL drop · Lekki Phase 1',
    author: 'QwEr…77Pp',
    amountText: '3 replies',
    upvotes: '6',
    downvotes: '0',
    valueText: '1d left',
    glyph: 'NT',
    latOffset: -0.0009,
    lngOffset: -0.0016,
    saved: false,
  },
  {
    id: 'note-shaded-bench',
    category: 'note',
    title: '“Shaded bench near gate B — best seat in the shade.”',
    subtitle: 'Lekki Conservation Centre',
    author: '5Rt…9sKd',
    amountText: '4 replies',
    upvotes: '28',
    downvotes: '1',
    valueText: '5d left',
    glyph: 'NT',
    latOffset: 0.0042,
    lngOffset: -0.0038,
    saved: true,
    savedAgoHours: 240,
  },
  // ── 4. Sponsored — always labelled ────────────────────────────────────
  {
    id: 'sponsored-helio-launch',
    category: 'sponsored',
    title: 'Helio Protocol token launch',
    subtitle: 'Claim an airdrop slot before TGE · by Helio…9xQw',
    amountText: 'TGE soon',
    valueText: '$HELIO',
    glyph: 'AD',
    latOffset: -0.0044,
    lngOffset: 0.0009,
    saved: false,
  },
  {
    id: 'sponsored-hackathon-booth',
    category: 'sponsored',
    title: 'Hackathon booth giveaway — Yaba',
    subtitle: 'Sponsor merch for builders · by 6Vb…2nMq',
    amountText: '500 spots',
    valueText: 'Sat 10:00',
    glyph: 'AD',
    latOffset: 0.0051,
    lngOffset: 0.0014,
    saved: true,
    savedAgoHours: 8,
  },
  {
    id: 'sponsored-cafe-offer',
    category: 'sponsored',
    title: '20% off at Surf & Sand Café',
    subtitle: 'Show this drop in-store · by Tsunami…4kDe',
    amountText: '-20%',
    valueText: 'This week',
    glyph: 'AD',
    latOffset: -0.0026,
    lngOffset: -0.0033,
    saved: false,
  },
  // ── 5. Discoveries — facts, market, on-chain activity ─────────────────
  {
    id: 'discovery-sol-market',
    category: 'discovery',
    title: 'SOL +2.4% today',
    subtitle: 'Market · CoinGecko · 1h ago',
    amountText: '$152.40',
    valueText: '+2.4%',
    glyph: 'SOL',
    image: SOL_IMAGE,
    latOffset: 0.0011,
    lngOffset: -0.0021,
    saved: true,
    savedAgoHours: 1,
  },
  {
    id: 'discovery-tps-fact',
    category: 'discovery',
    title: 'Solana hit 65,000 TPS peak this month',
    subtitle: 'Ecosystem fact · community-verified sources',
    badge: 'Fact',
    amountText: '65K TPS',
    valueText: 'Verified',
    glyph: 'DS',
    latOffset: -0.0015,
    lngOffset: 0.0037,
    saved: false,
  },
  {
    id: 'discovery-whale-move',
    category: 'discovery',
    title: 'Whale moved 120K SOL to an exchange',
    subtitle: 'On-chain activity · 24 min ago · watch 9xQ…7wEr',
    badge: 'On-chain',
    amountText: '120K SOL',
    valueText: '$18.3M',
    glyph: 'DS',
    latOffset: 0.0039,
    lngOffset: 0.0003,
    saved: true,
    savedAgoHours: 30,
  },
  {
    id: 'discovery-popcat-trending',
    category: 'discovery',
    title: 'POPCAT trending in Lagos searches',
    subtitle: 'Market · CoinGecko trending · 3h ago',
    amountText: 'POPCAT',
    valueText: '-1.8%',
    glyph: 'POP',
    image: POPCAT_IMAGE,
    latOffset: -0.0038,
    lngOffset: -0.0008,
    saved: false,
  },
  // ── 6. Opportunities — jobs, hackathons, bounties, meetups ────────────
  {
    id: 'opportunity-hackathon',
    category: 'opportunity',
    title: 'Lagos Solana Hackathon — $50K in prizes',
    subtitle: 'Hackathon · Yaba tech hub · Feb 14–16',
    amountText: '$50K',
    valueText: '3 days',
    glyph: 'OP',
    latOffset: 0.0061,
    lngOffset: -0.0012,
    saved: true,
    savedAgoHours: 168,
  },
  {
    id: 'opportunity-bounty',
    category: 'opportunity',
    title: 'Bounty: fix the Anchor CPI bug',
    subtitle: 'Bounty · remote · by 2Fd…8HjK',
    amountText: '5,000 USDC',
    valueText: 'Open',
    glyph: 'OP',
    latOffset: -0.0054,
    lngOffset: 0.0041,
    saved: false,
  },
  {
    id: 'opportunity-job',
    category: 'opportunity',
    title: 'Frontend dev — Solana wallet team',
    subtitle: 'Job · remote · full-time · by 7Qm…3vBn',
    amountText: 'Job',
    valueText: 'Apply by Fri',
    glyph: 'OP',
    latOffset: 0.0007,
    lngOffset: 0.0046,
    saved: true,
    savedAgoHours: 96,
  },
  {
    id: 'opportunity-meetup',
    category: 'opportunity',
    title: 'Solana builders meetup — Ikoyi',
    subtitle: 'Meetup · Thu 18:00 · harbour deck',
    amountText: '42 going',
    valueText: 'RSVP',
    glyph: 'OP',
    latOffset: -0.0049,
    lngOffset: -0.0027,
    saved: false,
  },
]

/** The bookmarked subset shown on the Bookmarks page. */
export const BOOKMARKED_ITEMS: DiscoverableItem[] = DISCOVERABLE_ITEMS.filter((item) => item.saved)

/** Category + free-text predicate shared by the Map search/filters UI. */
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
