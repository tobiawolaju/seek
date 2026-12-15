import { useEffect, useState } from 'react'

import type { DiscoverableItem, TokenIntel } from '@/features/discovery/data/discoverable-items'

/**
 * Live CoinGecko token intel for an item: seed `tokenIntel` values are the
 * instant fallback, refreshed from the server proxy's deterministic
 * `/api/token-intel` endpoint (60s server cache + 60s client cache).
 * No API key exists in the client — see /proxy.
 */

type IntelResponse = {
  auditScore?: number
  coingeckoSummary?: string
  livePriceUsd?: number
  priceChange24h?: number
  recyclingRisk?: string
  starRating?: number
}

const cache = new Map<string, { at: number; intel: TokenIntel }>()

export function useTokenIntel(item: DiscoverableItem): TokenIntel | undefined {
  const seed = item.tokenIntel
  const coingeckoId = seed?.coingeckoId
  const mintAddress = seed?.mintAddress
  const [live, setLive] = useState<TokenIntel | undefined>(undefined)

  useEffect(() => {
    if (!coingeckoId || !seed) return
    const key = `${coingeckoId}|${mintAddress ?? ''}`
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < 60_000) {
      return
    }
    const proxyUrl = process.env.EXPO_PUBLIC_API_PROXY_URL?.replace(/\/$/, '')
    if (!proxyUrl) return

    let active = true
    const query = new URLSearchParams({ coingeckoId })
    if (mintAddress) query.set('mint', mintAddress)
    fetch(`${proxyUrl}/api/token-intel?${query.toString()}`)
      .then((response) =>
        response.ok ? (response.json() as Promise<IntelResponse>) : Promise.reject(new Error(String(response.status))),
      )
      .then((data) => {
        if (!active) return
        const merged: TokenIntel = {
          ...seed,
          auditScore: data.auditScore ?? seed.auditScore,
          coingeckoSummary: data.coingeckoSummary ?? seed.coingeckoSummary,
          livePriceUsd: data.livePriceUsd ?? seed.livePriceUsd,
          priceChange24h: data.priceChange24h ?? seed.priceChange24h,
          recyclingRisk: data.recyclingRisk ?? seed.recyclingRisk,
          starRating: data.starRating ?? seed.starRating,
        }
        cache.set(key, { at: Date.now(), intel: merged })
        setLive(merged)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
    // Seed identity is captured by its ids; seed values only merge over the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coingeckoId, mintAddress])

  const cached = coingeckoId ? cache.get(`${coingeckoId}|${mintAddress ?? ''}`) : undefined
  return live ?? cached?.intel ?? seed
}
