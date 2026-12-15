// SEEK CoinGecko proxy — the ONLY place the CoinGecko API key exists.
//
// The Expo client calls this server (`EXPO_PUBLIC_API_PROXY_URL`, no key,
// no key headers). This server injects `x-cg-pro-api-key` server-side and
// forwards to CoinGecko Pro. Deploy on Render (see README.md in this
// folder); set COINGECKO_API_KEY as a Render env var (secret, never synced
// into the repo).

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import express from 'express'

const PORT = process.env.PORT || 3000
const API_KEY = process.env.COINGECKO_API_KEY || ''
const KEY_HEADER = process.env.COINGECKO_KEY_TYPE === 'demo' ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key'
const UPSTREAM_BASE = (process.env.COINGECKO_API_BASE || 'https://pro-api.coingecko.com/api/v3').replace(/\/$/, '')
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*'
const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN || 30)
const UPSTREAM_TIMEOUT_MS = 15_000

// Only the CoinGecko routes the app uses (paths relative to /api/v3).
const ALLOWED_ROUTES = [
  /^\/ping$/,
  /^\/simple\/price$/,
  /^\/coins\/markets$/,
  /^\/coins\/[a-z0-9-]+$/,
  /^\/coins\/[a-z0-9-]+\/market_chart$/,
  /^\/search\/trending$/,
  /^\/onchain\/networks\/solana\/.+$/,
]

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '16kb' }))

// CORS (mobile apps don't need it, but the web preview does).
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  next()
})

// Fixed-window per-IP rate limit (protects the server-side key quota).
const buckets = new Map()
function rateLimit(req, res, next) {
  const now = Date.now()
  const windowStart = Math.floor(now / 60_000) * 60_000
  const key = `${req.ip}|${windowStart}`
  const count = (buckets.get(key) || 0) + 1
  buckets.set(key, count)
  if (buckets.size > 10_000) buckets.clear()
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_PER_MIN))
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_LIMIT_PER_MIN - count)))
  if (count > RATE_LIMIT_PER_MIN) {
    return res.status(429).json({ error: 'rate limit exceeded' })
  }
  next()
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, coinGeckoKeyConfigured: Boolean(API_KEY), upstream: UPSTREAM_BASE })
})

// ---------------------------------------------------------------------------
// Deterministic token intel (no LLM): live price/volume from /coins/{id},
// onchain activity/liquidity from the Solana token endpoint, holder
// concentration from top_holders (best-effort). Cached 60s in memory.
// ---------------------------------------------------------------------------

const intelCache = new Map()

async function fetchCoinGecko(path) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const response = await fetch(`${UPSTREAM_BASE}${path}`, {
      headers: { accept: 'application/json', [KEY_HEADER]: API_KEY },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`upstream ${response.status} for ${path}`)
    return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function firstSentence(text) {
  const match = /^[^.!?]+[.!?]/.exec(text)
  return match ? match[0].trim() : text.slice(0, 160).trim()
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round1 = (value) => Math.round(value * 10) / 10

app.get('/api/token-intel', rateLimit, async (req, res) => {
  const coingeckoId = String(req.query.coingeckoId || '')
  const mint = String(req.query.mint || '')
  if (!/^[a-z0-9-]+$/.test(coingeckoId)) {
    return res.status(400).json({ error: 'coingeckoId query param is required (lowercase id)' })
  }
  if (mint && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
    return res.status(400).json({ error: 'mint must be a base58 Solana mint address' })
  }
  if (!API_KEY) return res.status(503).json({ error: 'COINGECKO_API_KEY is not configured on the server' })

  const cacheKey = `${coingeckoId}|${mint}`
  const hit = intelCache.get(cacheKey)
  if (hit && Date.now() - hit.at < 60_000) {
    return res.json({ ...hit.body, cached: true })
  }

  try {
    const [coin, onchain, holders] = await Promise.all([
      fetchCoinGecko(`/coins/${coingeckoId}`),
      mint ? fetchCoinGecko(`/onchain/networks/solana/tokens/${mint}`).catch(() => null) : null,
      mint ? fetchCoinGecko(`/onchain/networks/solana/tokens/${mint}/top_holders?limit=10`).catch(() => null) : null,
    ])

    const market = coin?.market_data || {}
    const attrs = onchain?.data?.attributes || {}
    const livePriceUsd = market.current_price?.usd ?? (attrs.price_usd ? Number(attrs.price_usd) : null)
    const priceChange24h = market.price_change_percentage_24h ?? null
    const volume24hUsd = market.total_volume?.usd ?? (attrs.volume_usd?.h24 ? Number(attrs.volume_usd.h24) : null)
    const onchainVolume24hUsd = attrs.volume_usd?.h24 ? Number(attrs.volume_usd.h24) : null
    // Real onchain token shape: no tx/liquidity fields there — liquidity is
    // total_reserve_in_usd and tx counts live on the top pool's attributes.
    const liquidityUsd = attrs.liquidity_usd
      ? Number(attrs.liquidity_usd)
      : attrs.total_reserve_in_usd
        ? Number(attrs.total_reserve_in_usd)
        : null
    const topPoolRef = onchain?.data?.relationships?.top_pools?.data?.[0]?.id
    const topPoolId = typeof topPoolRef === 'string' ? topPoolRef.replace(/^solana_/, '') : null
    const pool = topPoolId
      ? await fetchCoinGecko(`/onchain/networks/solana/pools/${topPoolId}`).catch(() => null)
      : null
    const poolAttrs = pool?.data?.attributes || {}
    const tx24h = poolAttrs.transactions?.h24 || attrs.transactions?.h24
    const transactions24h =
      tx24h && (typeof tx24h.buys === 'number' || typeof tx24h.sells === 'number')
        ? (tx24h.buys || 0) + (tx24h.sells || 0)
        : null

    // Real top_holders shape: data.attributes.holders[] with percentage strings (e.g. "10.6207").
    const holderRows = Array.isArray(holders?.data?.attributes?.holders)
      ? holders.data.attributes.holders
      : Array.isArray(holders?.data)
        ? holders.data.map((holder) => holder?.attributes ?? holder)
        : []
    let top10HolderConcentration = null
    if (holderRows.length > 0) {
      let sum = 0
      for (const holder of holderRows.slice(0, 10)) {
        const pct = Number(holder?.percentage ?? 0)
        sum += pct > 1 ? pct / 100 : pct
      }
      top10HolderConcentration = Math.round(clamp(sum, 0, 1) * 1000) / 1000
    }

    const volumeScore = volume24hUsd ? clamp((Math.log10(volume24hUsd + 1) - 4) / 5, 0, 1) : 0.15
    const txScore = transactions24h ? clamp((Math.log10(transactions24h + 1) - 3) / 3.5, 0, 1) : 0.15
    const starRating = round1(clamp(1 + 4 * (0.6 * volumeScore + 0.4 * txScore), 1, 5))

    // Wash/recycling ratio compares like-for-like DEX volume vs DEX liquidity
    // when onchain volume exists, else falls back to global market volume.
    const ratioVolume = onchainVolume24hUsd ?? volume24hUsd
    const ratio = liquidityUsd && ratioVolume ? ratioVolume / liquidityUsd : null
    let auditScore = 100
    if (ratio !== null) {
      if (ratio > 10) auditScore -= 30
      else if (ratio > 5) auditScore -= 20
      else if (ratio > 2) auditScore -= 10
      else if (ratio > 1.5) auditScore -= 5
    }
    if (top10HolderConcentration !== null) {
      if (top10HolderConcentration > 0.5) auditScore -= 25
      else if (top10HolderConcentration > 0.35) auditScore -= 15
      else if (top10HolderConcentration > 0.2) auditScore -= 8
    }
    if (!onchain) auditScore -= 10
    auditScore = Math.round(clamp(auditScore, 0, 100))

    let recyclingRisk
    if (ratio === null && top10HolderConcentration === null) {
      recyclingRisk = 'Moderate · Watch volume'
    } else if (ratio > 5 || (ratio > 2 && top10HolderConcentration > 0.35)) {
      recyclingRisk = 'High · Recycled/Thin liquidity'
    } else if (ratio > 1.5 || top10HolderConcentration > 0.25) {
      recyclingRisk = 'Moderate · Watch volume'
    } else {
      recyclingRisk = 'Low · Organic'
    }

    const categories = (coin?.categories || []).filter(Boolean).slice(0, 3)
    const description = firstSentence(stripHtml(coin?.description?.en || ''))
    const coingeckoSummary = [categories.length ? `${categories.join(' · ')}.` : '', description]
      .filter(Boolean)
      .join(' ')
      .trim()

    const body = {
      coingeckoId,
      mintAddress: mint || null,
      ticker: (coin?.symbol || attrs.symbol || '').toString().toUpperCase() || null,
      livePriceUsd: livePriceUsd ?? null,
      priceChange24h,
      volume24hUsd,
      transactions24h,
      liquidityUsd,
      top10HolderConcentration,
      categories,
      coingeckoSummary: coingeckoSummary || null,
      starRating,
      auditScore,
      recyclingRisk,
      fetchedAt: new Date().toISOString(),
    }
    intelCache.set(cacheKey, { at: Date.now(), body })
    res.json({ ...body, cached: false })
  } catch (error) {
    res.status(502).json({ error: 'token intel fetch failed', detail: String(error?.message || error) })
  }
})

// ---------------------------------------------------------------------------
// Solana analytics (canonical markets + trending pools) and the dynamic
// 2km-radius map worker. Deterministic scoring only — no LLM.
// ---------------------------------------------------------------------------

const CANONICAL_TOKENS = [
  { coingeckoId: 'solana', mintAddress: 'So11111111111111111111111111111111111111112', ticker: 'SOL' },
  { coingeckoId: 'usd-coin', mintAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', ticker: 'USDC' },
  { coingeckoId: 'bonk', mintAddress: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', ticker: 'BONK' },
  { coingeckoId: 'jupiter-exchange-solana', mintAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', ticker: 'JUP' },
  { coingeckoId: 'paypal-usd', mintAddress: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', ticker: 'PYUSD' },
  { coingeckoId: 'pyth-network', mintAddress: null, ticker: 'PYTH' },
  { coingeckoId: 'raydium', mintAddress: null, ticker: 'RAY' },
  { coingeckoId: 'jito-governance-token', mintAddress: null, ticker: 'JTO' },
  { coingeckoId: 'render-token', mintAddress: null, ticker: 'RENDER' },
  { coingeckoId: 'helium', mintAddress: null, ticker: 'HNT' },
]

let analyticsCache = null
const radiusGridCache = new Map()

function momentumLabel(change) {
  if (change === null || change === undefined) return 'Unknown'
  if (change >= 10) return 'Surging'
  if (change >= 3) return 'Hot'
  if (change > 0) return 'Gaining'
  if (change >= -3) return 'Steady'
  if (change >= -10) return 'Cooling'
  return 'Sliding'
}

function scoreToken({
  volume24hUsd,
  transactions24h,
  liquidityUsd,
  onchainVolume24hUsd,
  buys,
  sells,
  top10HolderConcentration,
}) {
  const volumeScore = volume24hUsd ? clamp((Math.log10(volume24hUsd + 1) - 4) / 5, 0, 1) : 0.15
  const txScore = transactions24h ? clamp((Math.log10(transactions24h + 1) - 3) / 3.5, 0, 1) : 0.15
  const starRating = round1(clamp(1 + 4 * (0.6 * volumeScore + 0.4 * txScore), 1, 5))
  const ratioVolume = onchainVolume24hUsd ?? volume24hUsd
  const ratio = liquidityUsd && ratioVolume ? ratioVolume / liquidityUsd : null
  let auditScore = 100
  if (ratio !== null) {
    if (ratio > 10) auditScore -= 30
    else if (ratio > 5) auditScore -= 20
    else if (ratio > 2) auditScore -= 10
    else if (ratio > 1.5) auditScore -= 5
  }
  if (typeof buys === 'number' && typeof sells === 'number' && buys + sells > 0) {
    const asymmetry = Math.abs(buys - sells) / (buys + sells)
    if (asymmetry > 0.6) auditScore -= 10
    else if (asymmetry > 0.4) auditScore -= 5
  }
  if (top10HolderConcentration !== null && top10HolderConcentration !== undefined) {
    if (top10HolderConcentration > 0.5) auditScore -= 25
    else if (top10HolderConcentration > 0.35) auditScore -= 15
    else if (top10HolderConcentration > 0.2) auditScore -= 8
  }
  auditScore = Math.round(clamp(auditScore, 0, 100))
  let recyclingRisk
  if (ratio === null && (top10HolderConcentration === null || top10HolderConcentration === undefined)) {
    recyclingRisk = 'Moderate · Watch volume'
  } else if (ratio > 5 || (ratio > 2 && top10HolderConcentration > 0.35)) {
    recyclingRisk = 'High · Recycled/Thin liquidity'
  } else if (ratio > 1.5 || top10HolderConcentration > 0.25) {
    recyclingRisk = 'Moderate · Watch volume'
  } else {
    recyclingRisk = 'Low · Organic'
  }
  return { starRating, auditScore, recyclingRisk }
}

function summaryFromCoin(coin) {
  const categories = (coin?.categories || []).filter(Boolean).slice(0, 3)
  const description = firstSentence(stripHtml(coin?.description?.en || ''))
  return [categories.length ? `${categories.join(' · ')}.` : '', description].filter(Boolean).join(' ').trim() || null
}

async function buildSolanaAnalytics() {
  if (analyticsCache && Date.now() - analyticsCache.at < 60_000) {
    return { ...analyticsCache.body, cached: true }
  }
  if (!API_KEY) throw new Error('COINGECKO_API_KEY is not configured on the server')

  const ids = CANONICAL_TOKENS.map((token) => token.coingeckoId).join(',')
  const [markets, trending] = await Promise.all([
    fetchCoinGecko(`/coins/markets?vs_currency=usd&ids=${ids}&sparkline=false&price_change_percentage=24h`),
    fetchCoinGecko('/onchain/networks/solana/trending_pools?include=base_token,dex&duration=24h').catch(() => null),
  ])
  const marketsById = new Map((Array.isArray(markets) ? markets : []).map((row) => [row.id, row]))

  const canonical = await Promise.all(
    CANONICAL_TOKENS.map(async (token) => {
      const row = marketsById.get(token.coingeckoId)
      if (!row) return null
      const base = {
        coingeckoId: token.coingeckoId,
        mintAddress: token.mintAddress,
        ticker: (row.symbol || token.ticker).toUpperCase(),
        name: row.name || token.ticker,
        image: row.image || null,
        livePriceUsd: row.current_price ?? null,
        priceChange24h: row.price_change_percentage_24h ?? null,
        volume24hUsd: row.total_volume ?? null,
        marketCapUsd: row.market_cap ?? null,
        transactions24h: null,
        liquidityUsd: null,
        top10HolderConcentration: null,
        coingeckoSummary: null,
      }
      if (!token.mintAddress) {
        return {
          ...base,
          ...scoreToken({ volume24hUsd: base.volume24hUsd }),
          momentumLabel: momentumLabel(base.priceChange24h),
        }
      }
      const [coin, onchain, holders] = await Promise.all([
        fetchCoinGecko(`/coins/${token.coingeckoId}`).catch(() => null),
        fetchCoinGecko(`/onchain/networks/solana/tokens/${token.mintAddress}`).catch(() => null),
        fetchCoinGecko(`/onchain/networks/solana/tokens/${token.mintAddress}/top_holders?limit=10`).catch(() => null),
      ])
      const attrs = onchain?.data?.attributes || {}
      const topPoolRef = onchain?.data?.relationships?.top_pools?.data?.[0]?.id
      const topPoolId = typeof topPoolRef === 'string' ? topPoolRef.replace(/^solana_/, '') : null
      const pool = topPoolId
        ? await fetchCoinGecko(`/onchain/networks/solana/pools/${topPoolId}`).catch(() => null)
        : null
      const poolAttrs = pool?.data?.attributes || {}
      const tx24h = poolAttrs.transactions?.h24 || null
      const buys = typeof tx24h?.buys === 'number' ? tx24h.buys : null
      const sells = typeof tx24h?.sells === 'number' ? tx24h.sells : null
      const liquidityUsd = attrs.total_reserve_in_usd ? Number(attrs.total_reserve_in_usd) : null
      const onchainVolume24hUsd = attrs.volume_usd?.h24 ? Number(attrs.volume_usd.h24) : null
      const holderRows = Array.isArray(holders?.data?.attributes?.holders) ? holders.data.attributes.holders : []
      let top10HolderConcentration = null
      if (holderRows.length > 0) {
        let sum = 0
        for (const holder of holderRows.slice(0, 10)) {
          const pct = Number(holder?.percentage ?? 0)
          sum += pct > 1 ? pct / 100 : pct
        }
        top10HolderConcentration = Math.round(clamp(sum, 0, 1) * 1000) / 1000
      }
      const transactions24h = buys !== null && sells !== null ? buys + sells : null
      return {
        ...base,
        livePriceUsd: base.livePriceUsd ?? (attrs.price_usd ? Number(attrs.price_usd) : null),
        transactions24h,
        liquidityUsd,
        top10HolderConcentration,
        coingeckoSummary: summaryFromCoin(coin),
        ...scoreToken({
          volume24hUsd: base.volume24hUsd,
          transactions24h,
          liquidityUsd,
          onchainVolume24hUsd,
          buys,
          sells,
          top10HolderConcentration,
        }),
        momentumLabel: momentumLabel(base.priceChange24h),
      }
    }),
  )

  const includedById = new Map()
  for (const item of trending?.included || []) includedById.set(item.id, item)
  const trendingPools = []
  const trendingTokens = []
  for (const pool of (trending?.data || []).slice(0, 10)) {
    const attrs = pool?.attributes || {}
    const baseRef = pool?.relationships?.base_token?.data?.id
    const included = baseRef ? includedById.get(baseRef) : null
    const baseAttrs = included?.attributes || {}
    const tx24h = attrs.transactions?.h24 || {}
    const buys = typeof tx24h.buys === 'number' ? tx24h.buys : null
    const sells = typeof tx24h.sells === 'number' ? tx24h.sells : null
    const transactions24h = buys !== null && sells !== null ? buys + sells : null
    const volume24hUsd = attrs.volume_usd?.h24 ? Number(attrs.volume_usd.h24) : null
    const liquidityUsd = attrs.reserve_in_usd ? Number(attrs.reserve_in_usd) : null
    const priceChange24h = attrs.price_change_percentage?.h24 ? Number(attrs.price_change_percentage.h24) : null
    const livePriceUsd = attrs.base_token_price_usd ? Number(attrs.base_token_price_usd) : null
    trendingPools.push({
      poolAddress: attrs.address || null,
      name: attrs.name || null,
      volume24hUsd,
      reserveUsd: liquidityUsd,
      transactions24h,
      priceChange24h,
      baseToken: { symbol: baseAttrs.symbol || null, mintAddress: baseAttrs.address || null },
    })
    if (baseAttrs.address) {
      trendingTokens.push({
        coingeckoId: baseAttrs.coingecko_coin_id || null,
        mintAddress: baseAttrs.address,
        ticker: (baseAttrs.symbol || '').toUpperCase() || null,
        name: baseAttrs.name || attrs.name || null,
        image: baseAttrs.image_url || null,
        livePriceUsd,
        priceChange24h,
        volume24hUsd,
        marketCapUsd: attrs.market_cap_usd ? Number(attrs.market_cap_usd) : null,
        transactions24h,
        liquidityUsd,
        top10HolderConcentration: null,
        coingeckoSummary: null,
        ...scoreToken({ volume24hUsd, transactions24h, liquidityUsd, buys, sells, top10HolderConcentration: null }),
        momentumLabel: momentumLabel(priceChange24h),
        source: 'trending_pool',
      })
    }
  }

  const seen = new Set()
  const tokens = []
  for (const token of [...canonical.filter(Boolean), ...trendingTokens]) {
    const key = token.mintAddress || token.coingeckoId
    if (!key || seen.has(key)) continue
    seen.add(key)
    tokens.push(token)
  }

  const body = {
    generatedAt: new Date().toISOString(),
    tokens,
    trendingPools: trendingPools.slice(0, 5),
  }
  analyticsCache = { at: Date.now(), body }
  return { ...body, cached: false }
}

app.get('/api/coingecko/solana-analytics', rateLimit, async (_req, res) => {
  try {
    res.json(await buildSolanaAnalytics())
  } catch (error) {
    res.status(502).json({ error: 'solana analytics fetch failed', detail: String(error?.message || error) })
  }
})

function resolveFirebaseUrl() {
  if (process.env.FIREBASE_DATABASE_URL) return process.env.FIREBASE_DATABASE_URL.replace(/\/$/, '')
  try {
    const path =
      process.env.FIREBASE_GOOGLE_SERVICES_PATH ||
      fileURLToPath(new URL('../firebase/google-services.json', import.meta.url))
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    return parsed?.project_info?.firebase_url?.replace(/\/$/, '') || null
  } catch {
    return null
  }
}

/** Server-side RTDB secret (legacy database secret or token). Never exposed to clients. */
function dbSecret() {
  return process.env.FIREBASE_DATABASE_SECRET || process.env.FIREBASE_TOKEN || ''
}

function redactAuth(text) {
  return String(text || '').replace(/auth=[^&\s"']+/g, 'auth=REDACTED')
}

function withDbAuth(url) {
  const secret = dbSecret()
  return secret ? `${url}${url.includes('?') ? '&' : '?'}auth=${encodeURIComponent(secret)}` : url
}

let adminDbPromise = null
async function getAdminDb(firebaseUrl) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return null
  adminDbPromise ??= (async () => {
    try {
      const { cert, initializeApp } = await import('firebase-admin/app')
      const { getDatabase } = await import('firebase-admin/database')
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
      const app = initializeApp({ credential: cert(serviceAccount), databaseURL: firebaseUrl })
      return getDatabase(app)
    } catch (error) {
      console.error('firebase-admin init failed:', redactAuth(error?.message || error))
      return null
    }
  })()
  return adminDbPromise
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function pseudoWallet(id) {
  const bytes = createHash('sha256').update(id).digest()
  let wallet = ''
  for (let i = 0; i < 44; i++) wallet += BASE58_ALPHABET[bytes[i % bytes.length] % BASE58_ALPHABET.length]
  return wallet
}

const VENUE_TEMPLATES = [
  { name: 'Specialty Coffee Bar', venueType: 'Coffee Bar', acceptedFor: ['Specialty Coffee', 'Pastries'] },
  { name: 'Co-working Space', venueType: 'Co-working', acceptedFor: ['Day Pass', 'Meeting Room'] },
  { name: 'Street Food Stall', venueType: 'Street Food', acceptedFor: ['Street Food', 'Drinks'] },
  { name: 'Retail Store', venueType: 'Retail', acceptedFor: ['Retail Goods', 'Accessories'] },
  { name: 'Transit & Event Pass Kiosk', venueType: 'Transit Kiosk', acceptedFor: ['Event Pass', 'Transit Fare'] },
  { name: 'Bistro & Bakery', venueType: 'Bistro', acceptedFor: ['Meals', 'Baked Goods'] },
]
const INDOOR_FLOORS = [
  'Ground Floor · Counter',
  '1st Floor · Entrance',
  'Street Level · Stall',
  'Underground · Concourse',
]

app.post('/api/map/ensure-radius', rateLimit, async (req, res) => {
  const latitude = Number(req.body?.latitude)
  const longitude = Number(req.body?.longitude)
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return res.status(400).json({ error: 'valid latitude/longitude are required' })
  }
  const radiusKm = clamp(Number(req.body?.radiusKm) || 2, 0.5, 10)
  const count = clamp(Math.round(Number(req.body?.count) || 5), 1, 20)
  const gridKey = `${latitude.toFixed(2)}_${longitude.toFixed(2)}`

  const cachedGrid = radiusGridCache.get(gridKey)
  if (cachedGrid && Date.now() - cachedGrid.at < 60_000 && !req.body?.force) {
    return res.json({ generated: 0, existingCount: cachedGrid.existingCount, items: [], gridKey, cached: true })
  }

  const firebaseUrl = resolveFirebaseUrl()
  const adminDb = firebaseUrl ? await getAdminDb(firebaseUrl) : null
  let existingCount = 0
  if (firebaseUrl) {
    try {
      const data = adminDb
        ? (await adminDb.ref('discoverables').get()).val()
        : await (async () => {
            const response = await fetch(withDbAuth(`${firebaseUrl}/discoverables.json`))
            return response.ok ? response.json() : null
          })()
      if (data) {
        for (const record of Object.values(data || {})) {
          if (!record || record.status === 'archived') continue
          if (record.category !== 'spend-spot' && record.category !== 'geodrop') continue
          const loc = record.location || {}
          if (
            typeof loc.latitude === 'number' &&
            typeof loc.longitude === 'number' &&
            haversineKm(latitude, longitude, loc.latitude, loc.longitude) <= radiusKm
          ) {
            existingCount++
          }
        }
      }
    } catch {
      // Read failures fall through to generation; persistence reports its own status.
    }
  }

  radiusGridCache.set(gridKey, { at: Date.now(), existingCount })

  if (existingCount >= 4 && count <= existingCount) {
    return res.json({ generated: 0, existingCount, items: [], gridKey, cached: false })
  }
  const toGenerate = existingCount >= 4 ? Math.min(count - existingCount, 20) : count

  let analytics
  try {
    analytics = await buildSolanaAnalytics()
  } catch (error) {
    return res
      .status(502)
      .json({ error: 'analytics unavailable for generation', detail: String(error?.message || error) })
  }
  const tokens = analytics.tokens || []
  if (tokens.length === 0) return res.status(502).json({ error: 'no live tokens available for generation' })

  const now = Date.now()
  const items = []
  for (let i = 0; i < toGenerate; i++) {
    const token = tokens[i % tokens.length]
    const isGeodrop = i % 3 === 2
    const venue = VENUE_TEMPLATES[i % VENUE_TEMPLATES.length]
    const bearing = (i * 137.5 + (now % 360)) * (Math.PI / 180)
    const distanceKm = 0.15 + (((i * 37) % 100) / 100) * (radiusKm - 0.15)
    const dLat = (distanceKm * 1000 * Math.cos(bearing)) / 111_320
    const dLng = (distanceKm * 1000 * Math.sin(bearing)) / (111_320 * Math.cos((latitude * Math.PI) / 180))
    // RTDB keys cannot contain '.' — encode coords as scaled integers.
    const id = `gen-${Math.round(latitude * 1000)}-${Math.round(longitude * 1000)}-${now.toString(36)}-${i}`
    const creatorWallet = pseudoWallet(id)
    const tokenIntel = {
      coingeckoId: token.coingeckoId,
      mintAddress: token.mintAddress,
      ticker: token.ticker,
      coingeckoSummary: token.coingeckoSummary,
      starRating: token.starRating,
      auditScore: token.auditScore,
      recyclingRisk: token.recyclingRisk,
      livePriceUsd: token.livePriceUsd,
      priceChange24h: token.priceChange24h,
    }
    const record = isGeodrop
      ? {
          id,
          category: 'geodrop',
          title: `${token.ticker} drop nearby`,
          subtitle: `Live ${token.ticker} drop · $${token.livePriceUsd ?? '—'}`,
          badge: 'Live drop',
          amountText: `${token.ticker} drop`,
          valueText: token.livePriceUsd ? `$${token.livePriceUsd}` : 'Live',
          glyph: token.ticker,
          location: {
            latitude: Number((latitude + dLat).toFixed(6)),
            longitude: Number((longitude + dLng).toFixed(6)),
          },
          tokenIntel: { ...tokenIntel, acceptedFor: ['Token Drop Claim'], buildingName: 'GeoDrop point' },
          metadata: {
            kind: 'gps',
            creatorWallet,
            claimStatus: 'available',
            expiresText: 'Expires in 7d',
            unlockText: 'Open to claim',
          },
          creatorWallet,
          createdAt: now,
          updatedAt: now,
          expiresAt: now + 7 * 86_400_000,
          status: 'published',
        }
      : {
          id,
          category: 'spend-spot',
          title: `${venue.name} — pay in ${token.ticker}`,
          subtitle: `${venue.venueType} · ${token.ticker} accepted`,
          badge: `Spend ${token.ticker}`,
          amountText: `Pay ${token.ticker}`,
          valueText: token.livePriceUsd ? `$${token.livePriceUsd}` : token.ticker,
          glyph: token.ticker,
          location: {
            latitude: Number((latitude + dLat).toFixed(6)),
            longitude: Number((longitude + dLng).toFixed(6)),
          },
          tokenIntel: {
            ...tokenIntel,
            acceptedFor: venue.acceptedFor,
            buildingName: venue.name,
            indoorFloor: INDOOR_FLOORS[i % INDOOR_FLOORS.length],
          },
          metadata: {
            description: `${venue.name} accepting ${token.ticker} for ${venue.acceptedFor.join(', ').toLowerCase()}. Live ${token.ticker} intel via CoinGecko.`,
            venueType: venue.venueType,
          },
          creatorWallet,
          createdAt: now,
          updatedAt: now,
          status: 'published',
        }
    items.push(record)
  }

  let persistedCount = 0
  let persistError = null
  if (firebaseUrl) {
    for (const item of items) {
      try {
        if (adminDb) {
          await adminDb.ref(`discoverables/${item.id}`).set(item)
          persistedCount++
        } else {
          const response = await fetch(withDbAuth(`${firebaseUrl}/discoverables/${item.id}.json`), {
            body: JSON.stringify(item),
            headers: { 'Content-Type': 'application/json' },
            method: 'PUT',
          })
          if (response.ok) persistedCount++
          else if (!persistError) persistError = `HTTP ${response.status}`
        }
      } catch (error) {
        if (!persistError) persistError = redactAuth(error?.message || error)
      }
    }
  }

  radiusGridCache.set(gridKey, { at: Date.now(), existingCount: existingCount + persistedCount })
  res.json({ generated: items.length, existingCount, persistedCount, persistError, items, gridKey })
})

app.use('/api/v3', rateLimit, async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' })
  if (!req.path || !ALLOWED_ROUTES.some((pattern) => pattern.test(req.path))) {
    return res.status(403).json({ error: 'route not allowed' })
  }
  if (!API_KEY) return res.status(503).json({ error: 'COINGECKO_API_KEY is not configured on the server' })

  const upstreamUrl = `${UPSTREAM_BASE}${req.originalUrl.slice('/api/v3'.length)}`
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { accept: 'application/json', [KEY_HEADER]: API_KEY },
      signal: controller.signal,
    })
    const body = await upstream.text()
    res.status(upstream.status)
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json')
    res.send(body)
  } catch (error) {
    res.status(502).json({ error: 'upstream CoinGecko request failed', detail: String(error?.message || error) })
  } finally {
    clearTimeout(timeout)
  }
})

app.use((_req, res) => res.status(404).json({ error: 'not found' }))

app.listen(PORT, () => {
  console.log(`seek-coingecko-proxy listening on port ${PORT} (key configured: ${Boolean(API_KEY)})`)
})
