// SEEK CoinGecko proxy — the ONLY place the CoinGecko API key exists.
//
// The Expo client calls this server (`EXPO_PUBLIC_API_PROXY_URL`, no key,
// no key headers). This server injects `x-cg-pro-api-key` server-side and
// forwards to CoinGecko Pro. Deploy on Render (see README.md in this
// folder); set COINGECKO_API_KEY as a Render env var (secret, never synced
// into the repo).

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

// CORS (mobile apps don't need it, but the web preview does).
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN)
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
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
    const tx24h = attrs.transactions?.h24
    const transactions24h =
      tx24h && (typeof tx24h.buys === 'number' || typeof tx24h.sells === 'number')
        ? (tx24h.buys || 0) + (tx24h.sells || 0)
        : null
    const liquidityUsd = attrs.liquidity_usd ? Number(attrs.liquidity_usd) : null

    let top10HolderConcentration = null
    if (Array.isArray(holders?.data)) {
      let sum = 0
      for (const holder of holders.data.slice(0, 10)) {
        const pct = Number(holder?.attributes?.percentage ?? 0)
        sum += pct > 1 ? pct / 100 : pct
      }
      top10HolderConcentration = Math.round(clamp(sum, 0, 1) * 1000) / 1000
    }

    const volumeScore = volume24hUsd ? clamp((Math.log10(volume24hUsd + 1) - 4) / 5, 0, 1) : 0.15
    const txScore = transactions24h ? clamp((Math.log10(transactions24h + 1) - 3) / 3.5, 0, 1) : 0.15
    const starRating = round1(clamp(1 + 4 * (0.6 * volumeScore + 0.4 * txScore), 1, 5))

    const ratio = liquidityUsd && volume24hUsd ? volume24hUsd / liquidityUsd : null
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
