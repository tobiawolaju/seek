// Singapore showcase seed: 14 spend-spots + 6 GeoDrops + 3 spot-chat notes,
// enriched with LIVE CoinGecko analytics from the deployed proxy
// (GET /api/coingecko/solana-analytics, falling back to per-token
// /api/token-intel). Writes backups/discoverable-items.firebase.json and
// src/features/discovery/data/discoverable-items.json (bundled dev mode).
// Previous Lagos seed remains in git history + the original backup.

import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROXY_URL = (process.env.EXPO_PUBLIC_API_PROXY_URL || 'https://seek-mjbp.onrender.com').replace(/\/$/, '')
const BACKUP = join(ROOT, 'backups/discoverable-items.firebase.json')
const SRC_JSON = join(ROOT, 'src/features/discovery/data/discoverable-items.json')

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const FULL_WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SEED_BASE_TIME = Date.parse('2025-02-01T00:00:00Z')

function expandWallet(truncated, seedKey) {
  if (!truncated.includes('…') && FULL_WALLET_RE.test(truncated)) return truncated
  const [rawPrefix = '', rawSuffix = ''] = truncated.split('…')
  const bytes = createHash('sha256').update(`${seedKey}:${truncated}`).digest()
  let hashed = ''
  for (let i = 0; i < 64; i++) hashed += BASE58[bytes[i % bytes.length] % BASE58.length]
  const clean = (s) => [...s].filter((c) => BASE58.includes(c)).join('')
  const prefix = (clean(rawPrefix) + hashed).slice(0, 4)
  const suffix = (clean(rawSuffix) || hashed.slice(4, 8)).slice(-4).padStart(4, BASE58[7])
  return `${prefix}${hashed.slice(8, 44)}${suffix}`.slice(0, 44)
}

async function fetchJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`)
  return response.json()
}

const CANONICAL = [
  { coingeckoId: 'solana', mintAddress: 'So11111111111111111111111111111111111111112', ticker: 'SOL' },
  { coingeckoId: 'usd-coin', mintAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', ticker: 'USDC' },
  { coingeckoId: 'bonk', mintAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', ticker: 'BONK' },
  { coingeckoId: 'jupiter-exchange-solana', mintAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', ticker: 'JUP' },
  { coingeckoId: 'paypal-usd', mintAddress: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', ticker: 'PYUSD' },
]

async function loadTokens() {
  try {
    const analytics = await fetchJson(`${PROXY_URL}/api/coingecko/solana-analytics`)
    if (Array.isArray(analytics.tokens) && analytics.tokens.length > 0) {
      console.log(`analytics: ${analytics.tokens.length} live tokens from ${PROXY_URL}`)
      return analytics.tokens
    }
    throw new Error('analytics returned no tokens')
  } catch (error) {
    console.log(`analytics endpoint unavailable (${error.message}); falling back to per-token intel`)
    const tokens = await Promise.all(
      CANONICAL.map(async (token) => {
        const intel = await fetchJson(
          `${PROXY_URL}/api/token-intel?coingeckoId=${token.coingeckoId}&mint=${token.mintAddress}`,
        )
        return {
          coingeckoId: token.coingeckoId,
          mintAddress: token.mintAddress,
          ticker: intel.ticker || token.ticker,
          livePriceUsd: intel.livePriceUsd,
          priceChange24h: intel.priceChange24h,
          starRating: intel.starRating,
          auditScore: intel.auditScore,
          recyclingRisk: intel.recyclingRisk,
          coingeckoSummary: intel.coingeckoSummary,
        }
      }),
    )
    return tokens.filter((token) => token.livePriceUsd !== null && token.livePriceUsd !== undefined)
  }
}

const HUBS = {
  marinaBay: { latitude: 1.2834, longitude: 103.8607 },
  orchard: { latitude: 1.3048, longitude: 103.8318 },
  bugis: { latitude: 1.3009, longitude: 103.859 },
  raffles: { latitude: 1.284, longitude: 103.8515 },
  tiongBahru: { latitude: 1.2862, longitude: 103.827 },
  central: { latitude: 1.3521, longitude: 103.8198 },
}

const SPEND_VENUES = [
  {
    name: 'Marina Bay Roastery',
    hub: 'marinaBay',
    venueType: 'Coffee Bar',
    acceptedFor: ['Specialty Coffee', 'Pastries'],
  },
  { name: 'Orchard Road Café', hub: 'orchard', venueType: 'Café', acceptedFor: ['Brunch', 'Takeaway Coffee'] },
  { name: 'Bugis Street Food Hall', hub: 'bugis', venueType: 'Street Food', acceptedFor: ['Street Food', 'Drinks'] },
  {
    name: 'Raffles Place Coworking',
    hub: 'raffles',
    venueType: 'Co-working',
    acceptedFor: ['Day Pass', 'Meeting Room'],
  },
  { name: 'Tiong Bahru Bakery', hub: 'tiongBahru', venueType: 'Bakery', acceptedFor: ['Sourdough', 'Kaya Toast Set'] },
  { name: 'Clarke Quay Bistro', hub: 'marinaBay', venueType: 'Bistro', acceptedFor: ['Dinner', 'Riverfront Drinks'] },
  {
    name: 'Chinatown Heritage Retail',
    hub: 'raffles',
    venueType: 'Retail',
    acceptedFor: ['Souvenirs', 'Heritage Goods'],
  },
  { name: 'Little India Spice Mart', hub: 'bugis', venueType: 'Grocery', acceptedFor: ['Spices', 'Groceries'] },
  { name: 'Kampong Glam Books & Vinyl', hub: 'bugis', venueType: 'Bookshop', acceptedFor: ['Books', 'Vinyl Records'] },
  { name: 'Boat Quay Riverfront Bar', hub: 'raffles', venueType: 'Bar', acceptedFor: ['Cocktails', 'Bar Bites'] },
  {
    name: 'Marina Square Transit Kiosk',
    hub: 'marinaBay',
    venueType: 'Transit Kiosk',
    acceptedFor: ['Event Pass', 'Transit Fare'],
  },
  { name: 'ION Orchard Retail', hub: 'orchard', venueType: 'Retail', acceptedFor: ['Retail Goods', 'Gift Cards'] },
  { name: 'Tanjong Pagar Coffee Lab', hub: 'tiongBahru', venueType: 'Coffee Bar', acceptedFor: ['Espresso', 'Beans'] },
  { name: 'Bugis+ Retail Gallery', hub: 'bugis', venueType: 'Retail', acceptedFor: ['Fashion', 'Accessories'] },
]
const INDOOR_FLOORS = ['Ground Floor · Counter', '1st Floor · Entrance', 'Street Level · Stall', 'B1 · Concourse Kiosk']

function intelFor(token, extra = {}) {
  return {
    coingeckoId: token.coingeckoId,
    mintAddress: token.mintAddress,
    ticker: token.ticker,
    coingeckoSummary: token.coingeckoSummary ?? undefined,
    starRating: token.starRating ?? undefined,
    auditScore: token.auditScore ?? undefined,
    recyclingRisk: token.recyclingRisk ?? undefined,
    livePriceUsd: token.livePriceUsd ?? undefined,
    priceChange24h: token.priceChange24h ?? undefined,
    ...extra,
  }
}

const allTokens = await loadTokens()
// Seed records need a mint + CoinGecko id for live intel refreshes.
const tokens = allTokens.filter(
  (token) => token.mintAddress && token.coingeckoId && FULL_WALLET_RE.test(token.mintAddress),
)
if (tokens.length === 0) throw new Error('no live tokens with mint+coingeckoId available — check the proxy deployment')
console.log(`seed tokens (mint+id): ${tokens.map((t) => t.ticker).join(', ')}`)

const records = []

SPEND_VENUES.forEach((venue, i) => {
  const token = tokens[i % tokens.length]
  const hub = HUBS[venue.hub]
  const createdAt = SEED_BASE_TIME - i * 86_400_000
  records.push({
    id: `sg-spend-${venue.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}`,
    category: 'spend-spot',
    title: `${venue.name} — pay in ${token.ticker}`,
    subtitle: `${venue.venueType} · ${venue.hub === 'marinaBay' ? 'Marina Bay' : venue.hub}`,
    badge: `Spend ${token.ticker}`,
    amountText: `Pay ${token.ticker}`,
    valueText: token.livePriceUsd ? `$${token.livePriceUsd}` : token.ticker,
    glyph: token.ticker,
    image: token.image ?? undefined,
    location: {
      latitude: Number((hub.latitude + (((i * 37) % 10) - 5) * 0.0009).toFixed(6)),
      longitude: Number((hub.longitude + (((i * 53) % 10) - 5) * 0.0009).toFixed(6)),
    },
    metadata: {
      description: `${venue.name} (${venue.venueType}) accepting ${token.ticker} for ${venue.acceptedFor.join(', ').toLowerCase()}. Live ${token.ticker} intel via CoinGecko.`,
      venueType: venue.venueType,
    },
    tokenIntel: intelFor(token, {
      acceptedFor: venue.acceptedFor,
      buildingName: venue.name,
      indoorFloor: INDOOR_FLOORS[i % INDOOR_FLOORS.length],
    }),
    creatorWallet: expandWallet('GeoDrop…Seed', `sg-spend-${i}`),
    createdAt,
    updatedAt: createdAt,
    status: 'published',
  })
})

const DROP_AMOUNTS = { SOL: 0.05, USDC: 5, BONK: 5000000, JUP: 25, PYUSD: 5 }
const DROP_HUBS = ['marinaBay', 'bugis', 'orchard', 'raffles', 'tiongBahru', 'central']
DROP_HUBS.forEach((hubKey, i) => {
  const token = tokens[(i * 2) % tokens.length]
  const hub = HUBS[hubKey]
  const amount = DROP_AMOUNTS[token.ticker] ?? 100
  const usd = token.livePriceUsd ? amount * token.livePriceUsd : null
  const createdAt = SEED_BASE_TIME - (20 + i) * 86_400_000
  records.push({
    id: `sg-geodrop-${hubKey.toLowerCase()}`,
    category: 'geodrop',
    title: `${amount.toLocaleString()} ${token.ticker} drop — ${hubKey}`,
    subtitle: `Live ${token.ticker} drop · $${usd ? usd.toFixed(2) : '—'}`,
    badge: 'Live drop',
    amountText: `${amount.toLocaleString()} ${token.ticker}`,
    valueText: usd ? `$${usd.toFixed(2)}` : token.ticker,
    glyph: token.ticker,
    image: token.image ?? undefined,
    location: {
      latitude: Number((hub.latitude + 0.0012).toFixed(6)),
      longitude: Number((hub.longitude - 0.001).toFixed(6)),
    },
    metadata: {
      kind: i % 2 === 0 ? 'gps' : 'qr-marker',
      creatorWallet: expandWallet('GeoDrop…Seed', `sg-geodrop-${i}`),
      claimStatus: 'available',
      expiresText: 'Expires in 7d',
      unlockText: 'Open to claim',
    },
    tokenIntel: intelFor(token, { acceptedFor: ['Token Drop Claim'], buildingName: `${hubKey} drop point` }),
    creatorWallet: expandWallet('GeoDrop…Seed', `sg-geodrop-${i}`),
    createdAt,
    updatedAt: createdAt,
    expiresAt: createdAt + 7 * 86_400_000,
    status: 'published',
  })
})

const SEEK_SPOTS = [
  {
    hub: 'marinaBay',
    title: 'Discovery streak bonus — Marina Bay',
    subtitle: '5 spots found this week around Marina Bay',
    points: 150,
    level: 3,
    progress: 0.83,
    streakDays: 12,
    discoveries: 5,
    bonusText: 'Claim before Sunday midnight',
  },
  {
    hub: 'bugis',
    title: 'First-drop bonus — Bugis',
    subtitle: 'Claim your first GeoDrop in a new district',
    points: 100,
    level: 1,
    progress: 0.25,
    bonusText: 'Claim your first GeoDrop in a new district',
  },
  {
    hub: 'orchard',
    title: 'Seek Points spot — Orchard Road',
    subtitle: 'Check in along Orchard Road to earn',
    points: 75,
    level: 1,
    progress: 0.4,
    discoveries: 2,
  },
  {
    hub: 'raffles',
    title: 'Seek Points spot — Raffles Place',
    subtitle: 'Weekday explorer bonus in the CBD',
    points: 120,
    level: 2,
    progress: 0.6,
    streakDays: 4,
    contributions: 3,
  },
  {
    hub: 'tiongBahru',
    title: 'Seek Points spot — Tiong Bahru',
    subtitle: 'Neighborhood discovery bonus',
    points: 60,
    level: 1,
    progress: 0.15,
    discoveries: 1,
  },
]

SEEK_SPOTS.forEach((spot, i) => {
  const hub = HUBS[spot.hub]
  const createdAt = SEED_BASE_TIME - (40 + i) * 86_400_000
  records.push({
    id: `sg-seek-${spot.hub.toLowerCase()}`,
    category: 'seek-points',
    title: spot.title,
    subtitle: spot.subtitle,
    amountText: `${spot.points} pts`,
    valueText: `Level ${spot.level}`,
    glyph: 'SP',
    location: {
      latitude: Number((hub.latitude + 0.0018).toFixed(6)),
      longitude: Number((hub.longitude + 0.0014).toFixed(6)),
    },
    metadata: {
      bonusText: spot.bonusText,
      contributions: spot.contributions,
      discoveries: spot.discoveries,
      level: spot.level,
      points: spot.points,
      progress: spot.progress,
      streakDays: spot.streakDays,
    },
    creatorWallet: expandWallet('GeoDrop…Seed', `sg-seek-${i}`),
    createdAt,
    updatedAt: createdAt,
    status: 'published',
  })
})

const NOTES = [
  {
    id: 'note-sg-marina-spot',
    anchorIndex: 0,
    title: 'Just paid with USDC at Marina Bay roastery — instant MWA tap',
    subtitle: 'Marina Bay Roastery chat',
    amountText: '2 replies',
    replies: [
      {
        author: 'SGWa…llt1',
        message: 'Same here — settled before my kopi arrived.',
        timestampText: '1h ago',
        votes: 4,
      },
      { author: 'pay…SG22', message: 'NFC tag at the counter worked too.', timestampText: '32m ago', votes: 2 },
    ],
  },
  {
    id: 'note-sg-bugis-drop',
    anchorIndex: 6,
    title: '0.05 SOL GeoDrop still active near Bugis exit',
    subtitle: 'Bugis Street Food Hall chat',
    amountText: '2 replies',
    replies: [
      {
        author: 'hunt…SG88',
        message: 'Grabbed mine at lunch — still 2 left by the exit stairs.',
        timestampText: '2h ago',
        votes: 6,
      },
      {
        author: 'qr7…SG10',
        message: 'Indoor QR near the food hall gate works best.',
        timestampText: '1h ago',
        votes: 3,
      },
    ],
  },
  {
    id: 'note-sg-orchard-cafe',
    anchorIndex: 1,
    title: 'Orchard Road café took BONK for a flat white — zero drama',
    subtitle: 'Orchard Road Café chat',
    amountText: '1 replies',
    replies: [
      {
        author: 'bonk…fan7',
        message: 'Paid with BONK here last week, barista knew the drill.',
        timestampText: '3h ago',
        votes: 5,
      },
    ],
  },
]

NOTES.forEach((note, i) => {
  const anchor = records[note.anchorIndex]
  const createdAt = SEED_BASE_TIME - (30 + i) * 86_400_000
  records.push({
    id: note.id,
    category: 'note',
    title: note.title,
    subtitle: note.subtitle,
    amountText: note.amountText,
    valueText: '7d left',
    glyph: 'NT',
    location: { ...anchor.location },
    metadata: {
      authorWallet: expandWallet('SGWa…llt1', note.id),
      downvotes: 0,
      expiresText: '7d left',
      location: note.subtitle.replace(' chat', ''),
      postedAgoText: '3h ago',
      replies: note.replies.map((reply, index) => ({
        id: `${note.id}-r${index + 1}`,
        authorWallet: expandWallet(
          reply.author.includes('…') ? reply.author : `${reply.author}…0000`,
          `${note.id}-r${index + 1}`,
        ),
        createdAt: createdAt - (index + 1) * 3600_000,
        updatedAt: createdAt - (index + 1) * 3600_000,
        message: reply.message,
        timestampText: reply.timestampText,
        votes: reply.votes,
      })),
      upvotes: 12 + i,
    },
    creatorWallet: expandWallet('SGWa…llt1', note.id),
    createdAt,
    updatedAt: createdAt,
    expiresAt: createdAt + 7 * 86_400_000,
    status: 'published',
  })
})

// Validation
const errors = []
const counts = {}
for (const record of records) counts[record.category] = (counts[record.category] || 0) + 1
if (records.length !== 28) errors.push(`expected 28 records, got ${records.length}`)
if (counts['spend-spot'] !== 14 || counts.geodrop !== 6 || counts.note !== 3 || counts['seek-points'] !== 5)
  errors.push(`category counts wrong: ${JSON.stringify(counts)}`)
if (new Set(records.map((r) => r.id)).size !== records.length) errors.push('duplicate ids')
for (const record of records) {
  if (!/^[a-z0-9-]+$/.test(record.id)) errors.push(`${record.id}: unsafe id`)
  if (!FULL_WALLET_RE.test(record.creatorWallet)) errors.push(`${record.id}: creatorWallet not full base58`)
  const { latitude, longitude } = record.location
  if (!(latitude > 1.2 && latitude < 1.45 && longitude > 103.6 && longitude < 104.1))
    errors.push(`${record.id}: outside Singapore bbox`)
  if (record.category === 'spend-spot' || record.category === 'geodrop') {
    const intel = record.tokenIntel || {}
    for (const field of [
      'coingeckoId',
      'mintAddress',
      'ticker',
      'livePriceUsd',
      'starRating',
      'auditScore',
      'recyclingRisk',
    ]) {
      if (intel[field] === undefined || intel[field] === null)
        errors.push(`${record.id}: tokenIntel.${field} missing/null`)
    }
    if (intel.mintAddress && !FULL_WALLET_RE.test(intel.mintAddress)) errors.push(`${record.id}: mintAddress invalid`)
  }
}
if (/â|Ã|�/.test(JSON.stringify(records))) errors.push('mojibake found')
if (errors.length > 0) {
  console.error('VALIDATION FAILED')
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}

const json = `${JSON.stringify(records, null, 2)}\n`
writeFileSync(BACKUP, json)
writeFileSync(SRC_JSON, json)
console.log(`validated ${records.length} records (14 spend-spot, 6 geodrop, 3 note)`)
console.log(`backup: ${BACKUP}`)
console.log(`bundled: ${SRC_JSON}`)
for (const token of tokens.slice(0, 8)) {
  console.log(
    ` - ${token.ticker}: $${token.livePriceUsd} ★${token.starRating} audit ${token.auditScore} (${token.recyclingRisk})`,
  )
}
