# expo-kit-wallet

> 🎬 **Demo Video:** _TODO — add link_ · 📦 **Downloadable APK Release:** _TODO — add EAS build / GitHub release link_

This is an [Expo](https://expo.dev) development-client app template for Solana Mobile wallets. It uses
[@solana/kit](https://www.solanakit.com/) and [@wallet-ui/react-native-kit](https://wallet-ui.dev/) to connect to a
mobile wallet, read account state, and run example wallet actions.

## Technologies

- [@solana/kit](https://www.solanakit.com/)
- [@wallet-ui/react-native-kit](https://wallet-ui.dev/)
- [Expo](https://expo.dev)
- [HeroUI Native](https://heroui.com/docs/native)
- [Uniwind](https://uniwind.dev/) (Tailwind CSS for React Native)

## Included wallet flows

- Connect and disconnect a mobile wallet.
- Read the connected account balance and recent activity for the selected cluster.
- Show the connected wallet's primary `.skr` domain and a "Seeker verified" badge when it holds a Seeker Genesis Token.
- Sign a message with the connected account.
- Sign a memo transaction.
- Sign a Solana Sign-In payload.
- Sign and submit a memo transaction after checking the connected account can pay the transaction fee.

## Get started

1. Install dependencies.

   ```bash
   npm install
   ```

2. Build and run the Android development client.

   ```bash
   npm run android
   ```

This template depends on native modules and `expo-dev-client`, so use a development build instead of Expo Go.

You can start developing by editing the files inside the `src` directory. Expo Router routes live in `src/app`, and
feature code lives in `src/features`.

## Wallet and network notes

- Devnet and Testnet have default RPC URLs. Localhost and Mainnet are disabled until you add an RPC URL in
  Settings > Cluster.
- The `.skr` domain and Seeker Genesis Token lookups always read from mainnet through the public
  `https://api.mainnet-beta.solana.com` RPC, whichever cluster is selected.
- The app asks the selected mobile wallet to approve connection, message signing, sign-in, transaction signing, and
  transaction submission requests.
- The sign-and-send demo creates a Memo Program transaction with the text entered in the app. It checks the wallet
  balance for the estimated fee before submitting.

## Overview & Phone-Native Thesis

SEEK is a **real-world crypto spending map** built phone-native for Solana Mobile/Seeker devices. Instead of generic
crypto discovery, the map shows three kinds of place-based content:

- **Spend Spots** — physical venues (cafes, coworking, markets, services) that accept specific Solana tokens (SOL,
  USDC, BONK, JUP, PYUSD) for real goods/services, each with building/floor info, accepted items, and live token intel.
- **GeoDrops** — AR token drops (GPS and indoor QR-marker) that users physically walk up to and claim.
- **Notes** — user-generated spot chats/comments pinned to places (the only user-creatable map content).

The phone is the interface: marker-based AR overlays (no ARCore required) float venue/drop cards over the camera view,
QR scanning resolves both drop markers and wallet addresses, and **NFC tap-to-pay** (NDEF read + receive guide) plus
Mobile Wallet Adapter payments turn a tap on a venue's **Pay Now** into a wallet-signed SOL/SPL transfer. Discovery
content is Firebase Realtime Database-driven (`/discoverables`, `/notes`, `/users/{wallet}/…`); see `firebase/README.md`.

## How CoinGecko API is Used

All CoinGecko traffic goes through SEEK's own server-side proxy (`/proxy`, deployable on Render) so **zero API keys
ship in the APK** — the client only knows `EXPO_PUBLIC_API_PROXY_URL`. The proxy injects the `x-cg-pro-api-key` header
server-side and forwards only allow-listed routes:

- `/coins/markets` — wallet/feed token prices (USD values in My Portfolio and Engagements).
- `/coins/{id}`, `/onchain/networks/solana/tokens/{mint}`, `/onchain/networks/solana/tokens/{mint}/top_holders`, and
  `/simple/price` — via the deterministic `GET /api/token-intel?coingeckoId=<id>&mint=<mint>` endpoint (60s cache):
  live USD price + 24h change, top-3 categories + first clean description sentence as the summary, a **★ star rating
  (1.0–5.0)** derived deterministically from 24h USD volume and 24h onchain transaction count (buys + sells), and an
  **audit score (0–100) + recycling-risk badge** that penalize extreme volume/liquidity ratios (wash/recycling
  indicator) and high top-10 holder concentration — returning `Low · Organic`, `Moderate · Watch volume`, or
  `High · Recycled/Thin liquidity`. No LLM is involved.

## How Solana Mobile is Used

- Scaffolded from the Solana Mobile Expo template (`npx solana-mobile@latest create` lineage; `@wallet-ui/react-native-kit`
  on Mobile Wallet Adapter).
- **Spend & claim with MWA:** SOL/SPL payments and GeoDrop claims execute through Mobile Wallet Adapter
  `transact → signAndSendTransactions` (fee-checked via RPC before signing); Send supports SOL + SPL tokens with live
  CoinGecko conversion, QR-scanned or NFC-read recipients. Wallet-as-identity: the full Solana address is the canonical
  user id (Firebase custom-token auth verifies wallet signatures server-side; see `firebase/README.md`).
- **Android NFC:** `react-native-nfc-manager` NDEF reads populate the Send recipient from merchant tags (graceful
  fallback instructions when NFC is unavailable), and Receive shares a `solana:` payment URI for tap-to-receive.
- **Camera QR scanning:** ML Kit (native) / jsQR (web) decode QR markers for AR drops (`GEODROP_AR_TEST_001`,
  `SEEK_AR:<dropId>`) and wallet addresses in the Send flow.

## Singapore Showcase & 2 km CoinGecko Auto-Discovery

The live showcase seed targets **Singapore** (Marina Bay, Orchard Road, Bugis/Kampong Glam, Raffles Place, Tiong Bahru):
**23 records** — 14 spend-spots + 6 GeoDrops enriched with live CoinGecko analytics (prices, ★ ratings, audit scores,
trending Solana pool tokens), plus 3 spot-chat note threads. Regenerate with `node scripts/generate-singapore-seed.mjs`
(pulls live data from the deployed proxy) and seed RTDB with `node scripts/seed-firebase-discovery.mjs --apply`.

**2 km radius auto-discovery:** when the map center moves >1.5 km, the app asks the proxy
(`POST /api/map/ensure-radius`) to top up the area: grid-cell (1.1 km) + Haversine dedup against Firebase
`/discoverables`, then generates deterministic spend-spot/GeoDrop pins from live canonical + trending Solana tokens
within 0.15–2 km, persists them to RTDB, and merges them into the map with a “Discovered live CoinGecko token spots
within 2 km” toast. Analytics (`GET /api/coingecko/solana-analytics`) are cached 60s server-side.

## Setup & Environment

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_PROXY_URL=https://<your-proxy>.onrender.com` (this is the
   only client env var the CoinGecko proxy needs; never put an `EXPO_PUBLIC_*` API key in the app).
2. Deploy `/proxy` on Render (Root Directory `proxy`, Build `npm install`, Start `npm start`, secret env
   `COINGECKO_API_KEY`) — full steps in `proxy/README.md`. Health check: `GET /health`.
3. Firebase (optional until configured): follow `firebase/README.md` — project, `google-services.json`, rules deploy,
   seed via `scripts/seed-firebase-discovery.mjs`. Until `EXPO_PUBLIC_FIREBASE_DATABASE_URL` is set, the app serves the
   bundled demo seed in explicit dev mode.
4. `npm install`, then run/build like the template above (dev/preview EAS build required for frame processors).

## Data Attribution

SEEK displays cryptocurrency prices, market data, and token metadata powered by the CoinGecko API. Market data is fetched through SEEK's own server-side proxy (`/proxy`, deployable on Render) so no CoinGecko API key is ever bundled in the app; attribution ("Data powered by CoinGecko") is shown on the Wallet, My Engagements feed, token bottom sheets, and AR overlay/scan results. Learn more at [coingecko.com](https://www.coingecko.com?utm_source=seeker_app&utm_medium=referral).

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Solana documentation](https://solana.com/docs): Learn how to build on Solana.
- [Solana Kit documentation](https://www.solanakit.com/): Learn how to use the JavaScript SDK for Solana.
- [Uniwind documentation](https://uniwind.dev/): Learn how to style your app with Tailwind CSS.
- [Wallet UI documentation](https://wallet-ui.dev/): Learn how to build wallet-enabled Solana apps on web and mobile.
