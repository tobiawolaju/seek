// GeoDrop spend-map seed builder: original demo JSON -> Firebase records.
//
//   Input : backups/discoverable-items.original.json (created once, verbatim,
//           from the pre-Firebase demo JSON)
//   Output: backups/discoverable-items.firebase.json  (upgraded records)
//           src/features/discovery/data/discoverable-items.json (same records,
//           served only in explicit bundled dev mode)
//
// Pivot scope (map/AR categories): ONLY "spend-spot", "geodrop", "note".
// Legacy opportunity/discovery/seek-points/sponsored pins are dropped from
// the seed (Seek Points remains a per-user stat at /users/{wallet}/seekPoints).
// Base GeoDrop + Note records are upgraded from the original backup;
// spend-spot venues are defined below. Every spend-spot/geodrop record gets
// a deterministic `tokenIntel` block (live values refresh at runtime from
// the /proxy token-intel endpoint). Idempotent: re-running regenerates
// identical output from the untouched original backup.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_JSON = join(ROOT, 'src/features/discovery/data/discoverable-items.json')
const BACKUP_DIR = join(ROOT, 'backups')
const ORIGINAL_BACKUP = join(BACKUP_DIR, 'discoverable-items.original.json')
const UPGRADED_BACKUP = join(BACKUP_DIR, 'discoverable-items.firebase.json')

export const MAP_CENTRE = { latitude: 6.5244, longitude: 3.3792 }
const SEED_BASE_TIME = Date.parse('2025-02-01T00:00:00Z')
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const FULL_WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const MOJIBAKE_RE = /â|Ã|�/

mkdirSync(BACKUP_DIR, { recursive: true })

// 1. Preserve the original demo JSON verbatim (once).
if (!existsSync(ORIGINAL_BACKUP)) {
  writeFileSync(ORIGINAL_BACKUP, readFileSync(SRC_JSON))
  console.log(`backup written: ${ORIGINAL_BACKUP}`)
}

const original = JSON.parse(readFileSync(ORIGINAL_BACKUP, 'utf8'))
if (!Array.isArray(original)) throw new Error('original backup is not a JSON array')

/** Repair common UTF-8 mojibake sequences (e.g. â€” -> —, Â· -> ·, â€œ -> “). */
export function fixMojibake(value) {
  if (typeof value === 'string') {
    return value
      .replaceAll('â€”', '—')
      .replaceAll('â€“', '–')
      .replaceAll('â€œ', '“')
      .replaceAll('â€\u009d', '”')
      .replaceAll('â€', '"')
      .replaceAll('Â·', '·')
      .replaceAll('â€™', '’')
      .replaceAll('Ã©', 'é')
      .replaceAll('Ã¨', 'è')
  }
  if (Array.isArray(value)) return value.map(fixMojibake)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fixMojibake(v)]))
  }
  return value
}

/** Expand a truncated `Abcd…Wxyz` demo wallet to a complete 44-char base58 address (deterministic). */
export function expandWallet(truncated, seedKey) {
  if (typeof truncated !== 'string') return expandWallet('GeoDrop…Seed', seedKey)
  if (!truncated.includes('…') && FULL_WALLET_RE.test(truncated)) return truncated
  const [rawPrefix = '', rawSuffix = ''] = truncated.split('…')
  const bytes = createHash('sha256').update(`${seedKey}:${truncated}`).digest()
  let hashed = ''
  for (let i = 0; i < 64; i++) hashed += BASE58[bytes[i % bytes.length] % BASE58.length]
  const clean = (s) => [...s].filter((c) => BASE58.includes(c)).join('')
  const prefix = (clean(rawPrefix) + hashed).slice(0, 4)
  const suffix = (clean(rawSuffix) || hashed.slice(4, 8)).slice(-4).padStart(4, BASE58[7])
  const middle = hashed.slice(8, 44)
  return `${prefix}${middle}${suffix}`.slice(0, 44)
}

/**
 * Deterministic demo token intel (live values refresh via /api/token-intel).
 * SOL/USDC mints are canonical; BONK/JUP/PYUSD mints are valid-shaped demo
 * placeholders — verify against CoinGecko `/coins/{id}` platforms data
 * before live seeding (the intel endpoint tolerates onchain misses).
 */
const TOKEN_INTEL = {
  SOL: {
    coingeckoId: 'solana',
    mintAddress: 'So11111111111111111111111111111111111111112',
    ticker: 'SOL',
    coingeckoSummary: 'Layer-1 high-throughput smart contract network used for fast consumer payments and DeFi.',
    starRating: 4.9,
    auditScore: 96,
    recyclingRisk: 'Low · Organic',
    livePriceUsd: 152.4,
  },
  USDC: {
    coingeckoId: 'usd-coin',
    mintAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    ticker: 'USDC',
    coingeckoSummary: 'Fully-reserved USD stablecoin issued by Circle for dollar payments on-chain.',
    starRating: 4.8,
    auditScore: 98,
    recyclingRisk: 'Low · Organic',
    livePriceUsd: 1.0,
  },
  BONK: {
    coingeckoId: 'bonk',
    mintAddress: 'DezXAZ8z7Pnrn263n8p8SB6ovHgiBtv8FboXqiJeRq6J',
    ticker: 'BONK',
    coingeckoSummary: 'Solana memecoin distributed to the community with deep DEX liquidity.',
    starRating: 3.9,
    auditScore: 72,
    recyclingRisk: 'Moderate · Watch volume',
    livePriceUsd: 0.0000231,
  },
  JUP: {
    coingeckoId: 'jupiter-exchange-solana',
    mintAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsBM1',
    ticker: 'JUP',
    coingeckoSummary: 'Jupiter governance token for the leading Solana DEX aggregator.',
    starRating: 4.2,
    auditScore: 84,
    recyclingRisk: 'Low · Organic',
    livePriceUsd: 0.78,
  },
  PYUSD: {
    coingeckoId: 'paypal-usd',
    mintAddress: '2b96EE9HaGyx2ByqqzR2SmeVjc1Cwz9kQVCjrxLPiF8d',
    ticker: 'PYUSD',
    coingeckoSummary: 'PayPal-issued USD stablecoin for regulated dollar transfers and payments.',
    starRating: 4.7,
    auditScore: 95,
    recyclingRisk: 'Low · Organic',
    livePriceUsd: 1.0,
  },
}

const intelFor = (ticker, extra = {}) => ({ ...TOKEN_INTEL[ticker], ...extra })

function creatorFor(item) {
  const meta = item.metadata ?? {}
  const pick = [meta.creatorWallet, meta.author, meta.organizer, meta.sponsor].find(
    (v) => typeof v === 'string' && v.includes('…'),
  )
  const fromSubtitle = /by (\S+…\S+)/.exec(item.subtitle ?? '')?.[1]
  return expandWallet(pick ?? fromSubtitle ?? `${item.id.slice(0, 4)}…${item.id.slice(-4)}`, item.id)
}

function parseExpiryDays(item) {
  const text = `${item.metadata?.expiresText ?? ''} ${item.valueText ?? ''}`
  const match = /(\d+)d left/.exec(text)
  return match ? Number(match[1]) : null
}

function upgradeMetadata(item, createdAt) {
  const meta = { ...item.metadata }
  if (item.category === 'geodrop') meta.creatorWallet = expandWallet(meta.creatorWallet, item.id)
  if (item.category === 'note') {
    meta.authorWallet = expandWallet(meta.author, item.id)
    delete meta.author
    meta.replies = (meta.replies ?? []).map((reply, index) => {
      const { author, ...rest } = reply
      return {
        ...rest,
        authorWallet: expandWallet(author, `${item.id}:${reply.id}`),
        createdAt: createdAt - (index + 1) * 3600_000,
        updatedAt: createdAt - (index + 1) * 3600_000,
      }
    })
  }
  return meta
}

function upgradeBaseRecord(item, index) {
  const createdAt = SEED_BASE_TIME - index * 86_400_000
  const expiryDays = parseExpiryDays(item)
  const base = {
    id: item.id,
    category: item.category,
    title: item.title,
    subtitle: item.subtitle,
    ...(item.badge ? { badge: item.badge } : {}),
    amountText: item.amountText,
    valueText: item.valueText,
    glyph: item.glyph,
    ...(item.image ? { image: item.image } : {}),
    location: {
      latitude: Number((MAP_CENTRE.latitude + item.latOffset).toFixed(6)),
      longitude: Number((MAP_CENTRE.longitude + item.lngOffset).toFixed(6)),
    },
    metadata: upgradeMetadata(item, createdAt),
    creatorWallet: creatorFor(item),
    createdAt,
    updatedAt: createdAt,
    ...(expiryDays ? { expiresAt: createdAt + expiryDays * 86_400_000 } : {}),
    status: 'published',
  }
  if (item.category === 'geodrop') {
    const ticker = item.glyph === 'US' ? 'USDC' : item.glyph
    base.tokenIntel = intelFor(ticker, {
      acceptedFor: ['Token Drop Claim'],
      buildingName: item.title.split('—')[1]?.trim() ?? 'GeoDrop spot',
    })
  }
  return base
}

/** Spend-spot venues (draft shape mirrors the original demo item shape). */
const SPEND_SPOTS = [
  {
    id: 'spend-civic-cafe',
    title: 'Civic Innovation Hub Café — pay in SOL',
    subtitle: 'Specialty coffee · Ground Floor · Lekki',
    badge: 'Spend SOL',
    amountText: 'Coffee $4',
    valueText: 'SOL accepted',
    glyph: 'SOL',
    latOffset: 0.0022,
    lngOffset: 0.0015,
    ticker: 'SOL',
    buildingName: 'Civic Innovation Hub',
    indoorFloor: 'Ground Floor · Cafe Counter',
    acceptedFor: ['Specialty Coffee', 'Pastries', 'Co-working Day Pass'],
    venueType: 'Cafe / Co-working',
    description: 'Specialty coffee and day passes at the Civic Innovation Hub — tap and pay in SOL at the counter.',
  },
  {
    id: 'spend-surf-sand-cafe',
    title: 'Surf & Sand Café — pay in USDC',
    subtitle: 'Brunch & dine-in · Victoria Island',
    badge: 'Spend USDC',
    amountText: '-20% in USDC',
    valueText: 'This week',
    glyph: 'US',
    latOffset: -0.0026,
    lngOffset: -0.0033,
    ticker: 'USDC',
    buildingName: 'Surf & Sand Café',
    indoorFloor: 'Ground Floor · Tables & Counter',
    acceptedFor: ['Brunch', 'Dine-in', 'Takeaway Coffee'],
    venueType: 'Restaurant',
    description: 'Beachfront café redeeming USDC at the counter for brunch and dine-in orders.',
  },
  {
    id: 'spend-yaba-cowork',
    title: 'Yaba Tech Hub Coworking — pay in USDC',
    subtitle: 'Day passes & desks · Yaba',
    badge: 'Spend USDC',
    amountText: 'Day pass $8',
    valueText: 'USDC accepted',
    glyph: 'US',
    latOffset: 0.0051,
    lngOffset: 0.0014,
    ticker: 'USDC',
    buildingName: 'Yaba Tech Hub',
    indoorFloor: '2nd Floor · Front Desk',
    acceptedFor: ['Co-working Day Pass', 'Monthly Desk', 'Meeting Room Hour'],
    venueType: 'Co-working',
    description: 'Co-working day passes and meeting rooms payable in USDC at the front desk.',
  },
  {
    id: 'spend-lekki-bakery',
    title: 'Lekki Bakery & Roastory — pay in BONK',
    subtitle: 'Sourdough & pastries · Lekki Phase 1',
    badge: 'Spend BONK',
    amountText: 'Loaf $3',
    valueText: 'BONK accepted',
    glyph: 'BONK',
    latOffset: 0.003,
    lngOffset: -0.0019,
    ticker: 'BONK',
    buildingName: 'Lekki Bakery & Roastory',
    indoorFloor: 'Ground Floor · Bakery Counter',
    acceptedFor: ['Sourdough Loaves', 'Pastries', 'Roasted Coffee Beans'],
    venueType: 'Bakery',
    description: 'Neighborhood bakery taking BONK for sourdough, pastries, and beans.',
  },
  {
    id: 'spend-victoria-market',
    title: 'Victoria Island Market Hall — pay in JUP',
    subtitle: 'Local goods stalls · Victoria Island',
    badge: 'Spend JUP',
    amountText: 'Stall goods',
    valueText: 'JUP accepted',
    glyph: 'JUP',
    latOffset: -0.0018,
    lngOffset: 0.0024,
    ticker: 'JUP',
    buildingName: 'Victoria Island Market Hall',
    indoorFloor: 'Stall Row B',
    acceptedFor: ['Groceries', 'Local Goods', 'Handmade Items'],
    venueType: 'Market',
    description: 'Market stalls in the hall accepting JUP for groceries and handmade goods.',
  },
  {
    id: 'spend-marina-coffee',
    title: 'Marina Coffee Bar — pay in SOL',
    subtitle: 'Espresso by the water · Marina',
    badge: 'Spend SOL',
    amountText: 'Espresso $3',
    valueText: 'SOL accepted',
    glyph: 'SOL',
    latOffset: 0.0021,
    lngOffset: 0.0008,
    ticker: 'SOL',
    buildingName: 'Marina Coffee Bar',
    indoorFloor: 'Waterfront Deck · Kiosk',
    acceptedFor: ['Espresso', 'Iced Drinks', 'Breakfast Buns'],
    venueType: 'Coffee Bar',
    description: 'Waterfront coffee kiosk taking SOL for espresso and iced drinks.',
  },
  {
    id: 'spend-ikoyi-events',
    title: 'Ikoyi Harbour Events — pay in USDC',
    subtitle: 'Event tickets · Ikoyi harbour deck',
    badge: 'Spend USDC',
    amountText: 'Tickets $15',
    valueText: 'USDC accepted',
    glyph: 'US',
    latOffset: -0.0024,
    lngOffset: -0.0027,
    ticker: 'USDC',
    buildingName: 'Ikoyi Harbour Events',
    indoorFloor: 'Ticket Office · Harbour Deck',
    acceptedFor: ['Event Tickets', 'Boat Rides', 'Food Stalls'],
    venueType: 'Events Venue',
    description: 'Harbour events venue selling tickets and boat rides for USDC.',
  },
  {
    id: 'spend-ajah-grocer',
    title: 'Ajah Fresh Grocer — pay in PYUSD',
    subtitle: 'Groceries & produce · Ajah',
    badge: 'Spend PYUSD',
    amountText: 'Groceries',
    valueText: 'PYUSD accepted',
    glyph: 'PYUSD',
    latOffset: 0.0044,
    lngOffset: 0.003,
    ticker: 'PYUSD',
    buildingName: 'Ajah Fresh Grocer',
    indoorFloor: 'Ground Floor · Checkout',
    acceptedFor: ['Groceries', 'Fresh Produce', 'Household Items'],
    venueType: 'Grocery',
    description: 'Community grocer accepting PYUSD at checkout for groceries and produce.',
  },
  {
    id: 'spend-festac-barbers',
    title: 'Festac Fade Studio — pay in SOL',
    subtitle: 'Haircuts & trims · Festac',
    badge: 'Spend SOL',
    amountText: 'Cut $5',
    valueText: 'SOL accepted',
    glyph: 'SOL',
    latOffset: -0.0035,
    lngOffset: -0.002,
    ticker: 'SOL',
    buildingName: 'Festac Fade Studio',
    indoorFloor: 'Barber Chair 3 · Walk-ins',
    acceptedFor: ['Haircuts', 'Beard Trim', 'Hair Wash'],
    venueType: 'Barber',
    description: 'Barber studio taking SOL for cuts, trims, and washes — walk-ins welcome.',
  },
  {
    id: 'spend-iota-books',
    title: 'Iota Books & Vinyl — pay in JUP',
    subtitle: 'Books & vinyl · Victoria Island',
    badge: 'Spend JUP',
    amountText: 'Books $10',
    valueText: 'JUP accepted',
    glyph: 'JUP',
    latOffset: 0.0012,
    lngOffset: -0.0029,
    ticker: 'JUP',
    buildingName: 'Iota Books & Vinyl',
    indoorFloor: 'Mezzanine · Browse & Buy',
    acceptedFor: ['Books', 'Vinyl Records', 'Gift Cards'],
    venueType: 'Bookshop',
    description: 'Independent bookshop and vinyl store accepting JUP at the till.',
  },
]

function spendRecord(spot, index) {
  const createdAt = SEED_BASE_TIME - (20 + index) * 86_400_000
  return {
    id: spot.id,
    category: 'spend-spot',
    title: spot.title,
    subtitle: spot.subtitle,
    badge: spot.badge,
    amountText: spot.amountText,
    valueText: spot.valueText,
    glyph: spot.glyph,
    location: {
      latitude: Number((MAP_CENTRE.latitude + spot.latOffset).toFixed(6)),
      longitude: Number((MAP_CENTRE.longitude + spot.lngOffset).toFixed(6)),
    },
    metadata: { description: spot.description, venueType: spot.venueType },
    tokenIntel: intelFor(spot.ticker, {
      acceptedFor: spot.acceptedFor,
      buildingName: spot.buildingName,
      indoorFloor: spot.indoorFloor,
    }),
    creatorWallet: expandWallet('GeoDrop…Seed', spot.id),
    createdAt,
    updatedAt: createdAt,
    status: 'published',
  }
}

// 2. Build the pivot seed: upgraded GeoDrops + Notes from the original
// backup (all other legacy categories dropped), plus spend-spots.
const keptBase = original.filter((item) => item.category === 'geodrop' || item.category === 'note')
const upgraded = fixMojibake([
  ...keptBase.map((item, index) => upgradeBaseRecord(item, index)),
  ...SPEND_SPOTS.map((spot, index) => spendRecord(spot, index)),
])

// 3. Validation: 16-18 records, only the three pivot categories, tokenIntel
// on every spend/geodrop, complete wallets, sane coordinates, clean UTF-8,
// RTDB-safe ids, stable base ids preserved.
const errors = []
if (upgraded.length < 16 || upgraded.length > 18) errors.push(`expected 16-18 records, got ${upgraded.length}`)
const categories = [...new Set(upgraded.map((r) => r.category))].sort()
if (categories.join(',') !== 'geodrop,note,spend-spot') errors.push(`categories wrong: ${categories.join(',')}`)
if (new Set(upgraded.map((r) => r.id)).size !== upgraded.length) errors.push('duplicate record ids')
for (const record of upgraded) {
  if (!/^[a-z0-9-]+$/.test(record.id)) errors.push(`${record.id}: id is not a safe RTDB key`)
  if (!FULL_WALLET_RE.test(record.creatorWallet)) errors.push(`${record.id}: creatorWallet not full base58`)
  const { latitude, longitude } = record.location
  if (!(latitude > 6.4 && latitude < 6.7 && longitude > 3.2 && longitude < 3.6)) {
    errors.push(`${record.id}: location outside Lagos seed area`)
  }
  if (record.category !== 'note') {
    const intel = record.tokenIntel
    if (!intel) errors.push(`${record.id}: missing tokenIntel`)
    else {
      for (const field of [
        'coingeckoId',
        'mintAddress',
        'ticker',
        'coingeckoSummary',
        'starRating',
        'auditScore',
        'recyclingRisk',
        'livePriceUsd',
      ]) {
        if (intel[field] === undefined) errors.push(`${record.id}: tokenIntel.${field} missing`)
      }
      if (!FULL_WALLET_RE.test(intel.mintAddress)) errors.push(`${record.id}: mintAddress not full base58`)
    }
  }
  if (record.category === 'spend-spot' && (!record.tokenIntel.acceptedFor?.length || !record.tokenIntel.buildingName)) {
    errors.push(`${record.id}: spend-spot needs acceptedFor + buildingName`)
  }
  if (record.category === 'note') {
    if (!FULL_WALLET_RE.test(record.metadata.authorWallet)) errors.push(`${record.id}: authorWallet not full`)
    for (const reply of record.metadata.replies) {
      if (!FULL_WALLET_RE.test(reply.authorWallet)) errors.push(`${record.id}/${reply.id}: reply authorWallet not full`)
    }
  }
}
const serialized = JSON.stringify(upgraded)
if (MOJIBAKE_RE.test(serialized)) errors.push('mojibake/replacement character found (encoding corruption)')
for (const base of keptBase) {
  if (!upgraded.some((r) => r.id === base.id)) errors.push(`base record lost: ${base.id}`)
}

if (errors.length > 0) {
  console.error('VALIDATION FAILED')
  for (const error of errors) console.error(` - ${error}`)
  process.exit(1)
}

// 4. Write upgraded records (backup + bundled dev-mode source).
const json = `${JSON.stringify(upgraded, null, 2)}\n`
writeFileSync(UPGRADED_BACKUP, json)
writeFileSync(SRC_JSON, json)
console.log(`validated ${upgraded.length} records across ${categories.length} categories`)
console.log(`upgraded backup: ${UPGRADED_BACKUP}`)
console.log(`bundled dev-mode source: ${SRC_JSON}`)
for (const category of categories) {
  console.log(` - ${category}: ${upgraded.filter((r) => r.category === category).length}`)
}
