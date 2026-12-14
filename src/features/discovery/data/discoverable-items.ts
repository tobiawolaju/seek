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
 * The dataset below is realistic dummy JSON (no backend). Live, mutable
 * state lives in `discoverable-store.ts`, seeded from this file.
 */

export type DiscoverableCategory = 'geodrop' | 'seek-points' | 'note' | 'sponsored' | 'discovery' | 'opportunity'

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
  author: string
  message: string
  timestampText: string
  votes?: number
}

export type NoteMetadata = {
  author: string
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

type DiscoverableBase = {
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
  /** Offset from the map centre, in degrees (dummy positioning). */
  latOffset: number
  lngOffset: number
  /** Whether the item appears in My Engagements (bookmarks). */
  saved: boolean
  /** Hours since the item was saved; drives the chronological feed order. */
  savedAgoHours?: number
}

export type DiscoverableItem = DiscoverableBase &
  (
    | { category: 'geodrop'; metadata: GeodropMetadata }
    | { category: 'seek-points'; metadata: SeekPointsMetadata }
    | { category: 'note'; metadata: NoteMetadata }
    | { category: 'sponsored'; metadata: SponsoredMetadata }
    | { category: 'discovery'; metadata: DiscoveryMetadata }
    | { category: 'opportunity'; metadata: OpportunityMetadata }
  )

export const DISCOVERY_CATEGORY_ORDER: DiscoverableCategory[] = [
  'geodrop',
  'seek-points',
  'note',
  'sponsored',
  'discovery',
  'opportunity',
]

/** Centralized category configuration: label, tint, glyph, and icon name
 *  (MaterialIcons glyph for list/sheet avatars; map markers use their own
 *  inline SVG artwork keyed by the same category). */
export const DISCOVERY_CATEGORIES: Record<
  DiscoverableCategory,
  { glyph: string; icon: string; label: string; tint: string }
> = {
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
  geodrop: { amountText: '0.01 SOL', badge: 'New', title: 'New GeoDrop drop', valueText: '$1.52' },
  'seek-points': { amountText: '+25 pts', title: 'Seek Points spot', valueText: 'Level 1' },
  note: { amountText: '0 replies', title: 'New note', valueText: '7d left' },
  sponsored: { amountText: 'New offer', badge: 'New', title: 'Sponsored spot', valueText: 'Limited' },
  discovery: { amountText: 'Just now', badge: 'New', title: 'New discovery', valueText: 'New' },
  opportunity: { amountText: 'Reward TBD', badge: 'New', title: 'New opportunity', valueText: 'Open' },
}

/** Build a freshly created (dummy) item near the map centre for one category. */
export function createDiscoverableItem(category: DiscoverableCategory): DiscoverableItem {
  const defaults = CREATION_DEFAULTS[category]
  const base = {
    amountText: defaults.amountText,
    badge: defaults.badge,
    glyph: DISCOVERY_CATEGORIES[category].glyph,
    id: `custom-${category}-${Date.now()}`,
    latOffset: (Math.random() - 0.5) * 0.004,
    lngOffset: (Math.random() - 0.5) * 0.004,
    saved: true,
    savedAgoHours: 0,
    subtitle: 'Near you · just added',
    title: defaults.title,
    valueText: defaults.valueText,
  }

  switch (category) {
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
          author: 'You',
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
    saved: false,
    savedAgoHours: 5,
    metadata: {
      kind: 'gps',
      creatorWallet: '7xKz…9fQm',
      claimStatus: 'available',
      expiresText: 'Expires in 2h',
    },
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
    saved: false,
    savedAgoHours: 26,
    metadata: {
      kind: 'qr-marker',
      creatorWallet: '3mPq…8xTe',
      claimStatus: 'available',
    },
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
    metadata: {
      kind: 'gps',
      creatorWallet: '4De…77Qa',
      claimStatus: 'claimed',
    },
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
    saved: false,
    savedAgoHours: 50,
    metadata: {
      kind: 'gps',
      creatorWallet: 'F7aB…2cD9',
      claimStatus: 'locked',
      unlockText: 'Unlocks today 18:00',
    },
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
    saved: false,
    savedAgoHours: 120,
    metadata: {
      points: 1240,
      level: 3,
      progress: 0.62,
      streakDays: 5,
      discoveries: 14,
      contributions: 6,
    },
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
    saved: false,
    savedAgoHours: 3,
    metadata: {
      points: 150,
      level: 3,
      progress: 0.83,
      streakDays: 12,
      discoveries: 5,
      bonusText: 'Claim before Sunday midnight',
    },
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
    metadata: {
      points: 100,
      level: 1,
      progress: 0,
      bonusText: 'Claim your first GeoDrop in a new district',
    },
  },
  // ── 3. Notes — location messages & comments (tweet-style) ─────────────
  {
    id: 'note-suya-spot',
    category: 'note',
    title: '“Best suya spot by the bridge — near the marina steps.”',
    subtitle: 'Marina waterfront',
    amountText: '12 replies',
    valueText: '7d left',
    glyph: 'NT',
    latOffset: 0.0021,
    lngOffset: 0.0029,
    saved: false,
    savedAgoHours: 72,
    metadata: {
      author: '8Hd…3mZk',
      location: 'Marina waterfront',
      postedAgoText: '3d ago',
      expiresText: '7d left',
      upvotes: 19,
      downvotes: 2,
      replies: [
        {
          id: 'note-suya-spot-r1',
          author: 'QwEr…77Pp',
          message: 'Confirmed — the grill is right by the steps, cash only.',
          timestampText: '2d ago',
          votes: 8,
        },
        {
          id: 'note-suya-spot-r2',
          author: '5Rt…9sKd',
          message: 'Went yesterday, suya was ready in 10 minutes.',
          timestampText: '2d ago',
          votes: 5,
        },
        {
          id: 'note-suya-spot-r3',
          author: '3mPq…8xTe',
          message: 'Does he take USDC?',
          timestampText: '1d ago',
          votes: 2,
        },
        {
          id: 'note-suya-spot-r4',
          author: '8Hd…3mZk',
          message: 'Cash and transfer only.',
          timestampText: '1d ago',
          votes: 6,
        },
      ],
    },
  },
  {
    id: 'note-drop-comment',
    category: 'note',
    title: '“Still here as of 09:40 — bring a friend.”',
    subtitle: 'On the SOL drop · Lekki Phase 1',
    amountText: '3 replies',
    valueText: '1d left',
    glyph: 'NT',
    latOffset: -0.0009,
    lngOffset: -0.0016,
    saved: false,
    metadata: {
      author: 'QwEr…77Pp',
      location: 'On the SOL drop · Lekki Phase 1',
      postedAgoText: '2h ago',
      expiresText: '1d left',
      upvotes: 6,
      downvotes: 0,
      replies: [
        {
          id: 'note-drop-comment-r1',
          author: '5Rt…9sKd',
          message: 'On my way, five minutes out.',
          timestampText: '1h ago',
          votes: 3,
        },
        {
          id: 'note-drop-comment-r2',
          author: '8Hd…3mZk',
          message: 'Grabbed it — next one soon.',
          timestampText: '44m ago',
          votes: 4,
        },
      ],
    },
  },
  {
    id: 'note-shaded-bench',
    category: 'note',
    title: '“Shaded bench near gate B — best seat in the shade.”',
    subtitle: 'Lekki Conservation Centre',
    amountText: '4 replies',
    valueText: '5d left',
    glyph: 'NT',
    latOffset: 0.0042,
    lngOffset: -0.0038,
    saved: false,
    savedAgoHours: 240,
    metadata: {
      author: '5Rt…9sKd',
      location: 'Lekki Conservation Centre',
      postedAgoText: '10d ago',
      expiresText: '5d left',
      upvotes: 28,
      downvotes: 1,
      replies: [
        {
          id: 'note-shaded-bench-r1',
          author: 'QwEr…77Pp',
          message: 'Gate B bench is elite. Shade all afternoon.',
          timestampText: '9d ago',
          votes: 11,
        },
        {
          id: 'note-shaded-bench-r2',
          author: '3mPq…8xTe',
          message: 'Spotted it, thanks for this!',
          timestampText: '8d ago',
          votes: 4,
        },
        {
          id: 'note-shaded-bench-r3',
          author: 'F7aB…2cD9',
          message: 'Came here to charge my phone too. Bench supremacy.',
          timestampText: '6d ago',
          votes: 7,
        },
      ],
    },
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
    metadata: {
      sponsor: 'Helio…9xQw',
      offer: 'TGE soon',
      description: 'Claim an airdrop slot before the Helio Protocol token generation event.',
      availability: 'Limited slots',
      expiresText: 'Ends Friday',
      ctaLabel: 'View Campaign',
      terms: 'One slot per wallet. Not financial advice.',
    },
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
    saved: false,
    savedAgoHours: 8,
    metadata: {
      sponsor: '6Vb…2nMq',
      offer: '500 spots',
      description: 'Sponsor merch and a booth giveaway for builders attending the Yaba hackathon.',
      availability: '500 spots · Yaba tech hub',
      expiresText: 'Saturday 10:00',
      ctaLabel: 'Redeem Offer',
    },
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
    metadata: {
      sponsor: 'Tsunami…4kDe',
      offer: '-20%',
      description: 'Show this drop in-store at Surf & Sand Café to get 20% off your order.',
      availability: 'In-store · Victoria Island',
      expiresText: 'This week',
      ctaLabel: 'Redeem Offer',
      terms: 'Dine-in only. One redemption per wallet per day.',
    },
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
    saved: false,
    savedAgoHours: 1,
    metadata: {
      subtype: 'token',
      ticker: 'SOL',
      priceText: '$152.40',
      changeText: '+2.4%',
      marketInfo: '24h volume $3.1B · Rank #5',
      source: 'CoinGecko',
      timestampText: '1h ago',
    },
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
    metadata: {
      subtype: 'info',
      explanation:
        'Solana processed a peak of roughly 65,000 transactions per second this month, driven by high-throughput on-chain activity across DeFi venues and memecoin markets.',
      source: 'Community-verified sources',
      timestampText: 'Today',
    },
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
    saved: false,
    savedAgoHours: 30,
    metadata: {
      subtype: 'info',
      explanation:
        'Wallet 9xQ…7wEr moved 120,000 SOL (about $18.3M) into a centralized exchange deposit wallet 24 minutes ago — a move traders often watch for near-term supply pressure.',
      source: 'On-chain activity',
      timestampText: '24 min ago',
    },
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
    metadata: {
      subtype: 'token',
      ticker: 'POPCAT',
      priceText: '$0.0243',
      changeText: '-1.8%',
      marketInfo: 'Trending in Lagos searches · 3h ago',
      source: 'CoinGecko',
      timestampText: '3h ago',
    },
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
    saved: false,
    savedAgoHours: 168,
    metadata: {
      kind: 'hackathon',
      organizer: 'Yaba tech hub',
      rewardText: '$50K in prizes',
      deadlineText: 'Feb 14–16',
      locationText: 'Yaba, Lagos',
      remote: false,
      description: 'A 48-hour Solana hackathon for builders in Lagos. Form teams, ship a demo, and pitch on Sunday.',
      eligibility: 'Open to all builders',
      requirements: ['Build on Solana', 'Live demo on Sunday'],
      actionLabel: 'Register',
    },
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
    metadata: {
      kind: 'bounty',
      organizer: '2Fd…8HjK',
      rewardText: '5,000 USDC',
      deadlineText: 'Open until filled',
      locationText: 'Remote',
      remote: true,
      description: 'Reproduce and fix the Anchor CPI bug, with tests demonstrating the fix.',
      eligibility: 'Public submissions',
      requirements: ['Anchor framework experience', 'Passing reproduction test'],
      actionLabel: 'View Bounty',
    },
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
    saved: false,
    savedAgoHours: 96,
    metadata: {
      kind: 'job',
      organizer: '7Qm…3vBn',
      rewardText: 'Full-time role',
      deadlineText: 'Apply by Friday',
      locationText: 'Remote',
      remote: true,
      description: 'Frontend developer for a Solana wallet team, working on mobile-first wallet experiences.',
      eligibility: 'Remote · full-time',
      requirements: ['React Native', 'Solana/web3 experience'],
      actionLabel: 'Apply Now',
    },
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
    metadata: {
      kind: 'meetup',
      organizer: 'Harbour Deck',
      rewardText: '42 going',
      deadlineText: 'Thu 18:00',
      locationText: 'Ikoyi · harbour deck',
      remote: false,
      description: 'Monthly Solana builders meetup in Ikoyi — demos, lightning talks, and networking.',
      eligibility: 'Open to builders and curious newcomers',
      actionLabel: 'RSVP',
    },
  },
]

/** The bookmarked subset of the seed dataset (live views use the store). */
export const BOOKMARKED_ITEMS: DiscoverableItem[] = DISCOVERABLE_ITEMS.filter((item) => item.saved)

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
