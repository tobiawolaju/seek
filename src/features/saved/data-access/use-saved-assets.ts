import { useEffect, useState } from 'react'

import { readSavedAssetsCache, writeSavedAssetsCache } from '@/features/saved/data-access/saved-assets-cache'

// All CoinGecko traffic goes through our server-side proxy (see /proxy):
// the client holds NO API key — EXPO_PUBLIC_* values compile into the JS
// bundle inside the APK, so a key must never live here.
const PROXY_URL = process.env.EXPO_PUBLIC_API_PROXY_URL?.replace(/\/$/, '')
const CACHE_TTL_MS = 30 * 60 * 1000

export type SavedAsset = {
  id: string
  image?: string
  name: string
  price?: number
  symbol: string
  tag: string
  tint: string
  up: boolean
  value: string
}

const SEED: SavedAsset[] = [
  { id: 'solana', name: 'Solana', symbol: 'SOL', tag: 'Native', tint: '#14F195', up: true, value: '$152.40' },
  { id: 'bonk', name: 'Bonk', symbol: 'BONK', tag: 'Meme', tint: '#F97316', up: true, value: '$0.0000231' },
  { id: 'popcat', name: 'Popcat', symbol: 'POPCAT', tag: 'Meme', tint: '#A855F7', up: false, value: '$0.94' },
  {
    id: 'jupiter-exchange-solana',
    name: 'Jupiter',
    symbol: 'JUP',
    tag: 'Aggregator',
    tint: '#9945FF',
    up: true,
    value: '$0.78',
  },
]

type MarketRow = {
  current_price: number
  id: string
  image: string
  price_change_percentage_24h: number | null
}

type SavedAssetsCache = {
  fetchedAt: number
  rows: MarketRow[]
}

function mergeRows(rows: MarketRow[]) {
  const byId = new Map(rows.map((row) => [row.id, row]))
  return SEED.map((asset) => {
    const row = byId.get(asset.id)
    if (!row) return asset
    return {
      ...asset,
      image: row.image,
      price: row.current_price,
      up: (row.price_change_percentage_24h ?? 0) >= 0,
    }
  })
}

function readCache() {
  const raw = readSavedAssetsCache()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as SavedAssetsCache
    if (!Array.isArray(parsed.rows) || typeof parsed.fetchedAt !== 'number') return null
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null
    return parsed.rows
  } catch {
    return null
  }
}

export function useSavedAssets() {
  const [assets, setAssets] = useState<SavedAsset[]>(() => {
    const cached = readCache()
    return cached ? mergeRows(cached) : SEED
  })

  useEffect(() => {
    if (readCache()) return
    if (!PROXY_URL) return

    let active = true
    const controller = new AbortController()
    const ids = SEED.map((asset) => asset.id).join(',')

    fetch(`${PROXY_URL}/api/v3/coins/markets?vs_currency=usd&ids=${ids}&sparkline=false`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((rows: MarketRow[]) => {
        if (!active || !Array.isArray(rows)) return
        writeSavedAssetsCache(JSON.stringify({ fetchedAt: Date.now(), rows }))
        setAssets(mergeRows(rows))
      })
      .catch(() => undefined)

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return assets
}

export function formatSavedValue(asset: SavedAsset) {
  if (asset.price == null) return asset.value
  const price = asset.price
  if (price >= 1000) return `$${Math.round(price)}`
  if (price >= 1) return `$${price.toFixed(2)}`
  if (price >= 0.01) return `$${price.toFixed(4)}`
  if (price >= 0.0001) return `$${price.toFixed(6)}`
  return `$${price.toFixed(8)}`
}
