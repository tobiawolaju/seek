# SEEK CoinGecko Proxy (Render)

Keeps the CoinGecko API key **server-side only**. The Expo app calls this
proxy with no key and no key headers; the proxy injects
`x-cg-pro-api-key` when forwarding to CoinGecko Pro.

## Deploy on Render

1. In Render: **New → Web Service**, connect the `seek` repo.
2. Settings:
   - **Root Directory:** `proxy`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Environment variables:
   - `COINGECKO_API_KEY` — your CoinGecko Pro key (secret; Render "sync: false", never commit it)
   - `COINGECKO_KEY_TYPE` — optional, `pro` (default) or `demo`
   - `ALLOWED_ORIGIN` — optional, default `*` (set to your web preview origin to tighten)
   - `RATE_LIMIT_PER_MIN` — optional, default `30`
4. Deploy. Your endpoint will be:
   `https://<service-name>.onrender.com`
   (e.g. `https://seek-coingecko-proxy.onrender.com` — the name you pick
   in step 1). Health check: `GET /health`.

## Wire the app to it

Set in `.env` (local) and in the EAS **preview** environment (never commit a
real value in `.env.example`):

```
EXPO_PUBLIC_API_PROXY_URL=https://<service-name>.onrender.com
```

The app then calls `{EXPO_PUBLIC_API_PROXY_URL}/api/v3/coins/markets?…` —
no trailing `/api/v3` in the env var, and **delete the old
`EXPO_PUBLIC_COINGECKO_API_KEY` variable everywhere** (local `.env` and EAS
preview env) so it can't be bundled/comitted again.

## Token intel endpoint

`GET /api/token-intel?coingeckoId=<id>&mint=<solana_mint>` — deterministic
(no LLM), cached 60s in memory. Server-side it reads CoinGecko
`/coins/{id}` (price, 24h change/volume, categories, first clean
description sentence) plus `/onchain/networks/solana/tokens/{mint}` and
`/top_holders` when available, then computes `starRating` (volume +
onchain tx activity), `auditScore` (penalizes extreme volume/liquidity
ratios and top-10 holder concentration), and `recyclingRisk`
(`Low · Organic` / `Moderate · Watch volume` / `High · Recycled/Thin liquidity`).

## API surface

Only allow-listed GET routes under `/api/v3` are forwarded: `/ping`,
`/simple/price`, `/coins/markets`, `/coins/{id}`, `/coins/{id}/market_chart`,
`/search/trending`, and `/onchain/networks/solana/…`. Everything else → 403.
Per-IP rate limiting and CORS headers are applied. The key is read only from
the server environment and is never logged.
