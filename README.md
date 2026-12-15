# SEEK — Real-World Crypto Spend Map, AR & NFC Wallet for Solana Mobile

> 🎬 **Demo Video:** _TODO — add link (< 3 min)_ · 📦 **Downloadable APK Release:** _TODO — add GitHub Release / EAS APK link_

**SEEK** turns a Solana Mobile / Seeker phone into a real-world spending companion—showing **where tokens are actually accepted**, **whether a token's trading activity looks organic or recycled**, **what's nearby through the camera**, and **how to pay or claim drops via NFC, QR, and Mobile Wallet Adapter (MWA)**[cite: 1, 2, 3, 4].

---

## Why SEEK Exists (The Problem & Why People Use It)

Most crypto apps stop at price charts and swaps. When someone actually wants to **spend** crypto or check a token on the go, they face three everyday problems:

1. **Fragmented "Where Can I Spend This?" Info:** Users hold SOL, USDC, BONK, JUP, PYUSD, or trending Solana tokens, yet have no quick way to see local spend spots, nearby token drops, or real context from people who were just there.
2. **Thin or Recycled Onchain Activity:** A token can look lively on a quick glance while having weak liquidity, heavy holder concentration, or suspiciously lopsided volume-to-liquidity churn.
3. **Clunky Mobile Checkout & Discovery:** Switching between maps, block explorers, QR scanners, and wallets slows down real-world payments and discovery.

**Why people use SEEK next week:**
- **Check before you spend or claim:** See live CoinGecko pricing, a **1–5 ★ activity rating**, and an **Audit / Recycling Risk score** right on the map pin, engagement card, or AR overlay before tapping **Pay Now** or claiming a drop.
- **Location-anchored context:** Read and post **Spot Notes** tied to real places (the only user-creatable map content) and bookmark coins for quick reference.
- **Phone-native speed:** Scan QR codes, use Android NFC tap/receive flows, and sign SOL/SPL transfers directly through **Mobile Wallet Adapter (MWA)** without leaving the app.

---

## How CoinGecko API Drives the Product

CoinGecko market and onchain Solana data sits at the core of SEEK—routed through our server-side proxy (`/proxy` on Render) so **zero API keys ever ship inside the APK** (the client only uses `EXPO_PUBLIC_API_PROXY_URL`):

- **Live Prices & Market Context (`/simple/price`, `/coins/markets`, `/coins/{id}`):** Powers live USD conversions in **My Wallet** (Send/Receive), **My Engagements**, and spend/drop cards, plus deterministic utility summaries built from CoinGecko metadata (categories + description)—with **no LLM dependency**.
- **Onchain Solana Analytics (`/onchain/networks/solana/...` & `GET /api/token-intel`):** Computes:
  - **★ Activity Rating (1.0–5.0):** Derived deterministically from 24h trading volume and 24h onchain transaction activity (`buys + sells`) so users can spot active markets vs. dead tokens.
  - **Audit Score (0–100) & Recycling Risk Label:** Evaluates volume-to-liquidity ratios and top-holder concentration to flag potential wash/recycling patterns or thin liquidity (`Low · Organic`, `Moderate · Watch volume`, or `High · Recycled/Thin liquidity`).
- **2 km On-Demand Radius Discovery (`POST /api/map/ensure-radius` + `GET /api/coingecko/solana-analytics`):** When a user or judge opens the map in a new area (> 1.5 km shift with fewer than 4 nearby pins), the proxy checks grid/Haversine deduplication and generates localized spend spots and token drops from live canonical and trending Solana CoinGecko data—making new spots available globally.

> **Data Attribution:** All market prices, onchain metrics, and token metadata are powered by the **CoinGecko API** (`Data powered by CoinGecko`) and displayed wherever CoinGecko data appears in the app.

---

## How Solana Mobile & Phone Hardware Are Used

Built as a **native Android Expo app** (starting from the Solana Mobile Expo template—not a PWA or wrapped web app):

- **Mobile Wallet Adapter (MWA):** Connects to wallets and signs/sends SOL and SPL token transfers (`signAndSendTransactions`) with balance/fee checks—including a one-tap **Pay Now** handoff from Spend Spot sheets and AR cards straight into the prefilled **Send** sheet.
- **NFC & QR Payments:** Uses `react-native-nfc-manager` NDEF reading and a **Receive** QR + NFC tap-to-receive guide alongside camera QR scanning (ML Kit on native, `jsQR` on web) for wallet addresses and AR markers.
- **Camera AR & GeoDrops:** Overlays nearby spend spots (`★` rating, audit score, accepted items, **Pay Now**) and claimable/placeable **GeoDrops** over the live camera view.
- **Seeker Ecosystem Support:** Includes `.skr` domain and Seeker Genesis Token awareness alongside standard MWA wallet flows.

---

## Screenshots & Demo Walkthrough

_TODO — add 2 to 4 screenshots or GIFs here showing:_
1. **Map View + CoinGecko Intel Sheet** (`★` rating, audit/recycling score, accepted items, **Pay Now**)
2. **My Wallet** (Send/Receive buttons above Connect/Disconnect + live USD balance + CoinGecko attribution)
3. **AR Camera Overlay & GeoDrop** (live camera card + drop/claim flow)
4. **My Engagement & Spot Notes** (bookmarked tokens + location chat thread)

---

## Quick Start & Environment Setup

### 1. Deploy the CoinGecko Proxy (`/proxy`)
Deploy `/proxy` (e.g., on Render with Root Directory `proxy`, Build Command `npm install`, Start Command `npm start`) and configure server-side environment variables:
- `COINGECKO_API_KEY` (required — kept server-side only, never in Expo/APK)
- `FIREBASE_DATABASE_URL` and optional `FIREBASE_DATABASE_SECRET` (for server-side 2 km radius pin persistence)
- Optional `ALLOWED_ORIGIN`, `RATE_LIMIT_PER_MIN`

Verify health at `GET /health`.

### 2. Configure the Expo App (`.env`)
Copy `.env.example` to `.env` (never commit `.env` or real secrets):

```env
EXPO_PUBLIC_API_PROXY_URL=[https://your-proxy-service.onrender.com](https://your-proxy-service.onrender.com)
EXPO_PUBLIC_FIREBASE_DATABASE_URL=[https://your-project-default-rtdb.firebaseio.com](https://your-project-default-rtdb.firebaseio.com)
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id

```

See `.env.example` for the full list of client environment variables and `firebase/README.md` for Firebase Realtime Database setup, `google-services.json`, and seeding (`scripts/seed-firebase-discovery.mjs`).

### 3. Install & Build Native Android APK

```bash
npm install
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease

```

*(Or build via EAS Android profile for an installable `.apk` artifact.)*

---

## Network & Testing Notes

* Supports **Devnet** and **Mainnet** RPC configuration in the app; test/demo drops and local testing can run safely on Devnet with zero real funds at risk while still reading live CoinGecko market and onchain data.

---

## Resources

* [CoinGecko API](https://www.coingecko.com?utm_source=seeker_app&utm_medium=referral) & [CoinGecko API Docs](https://docs.coingecko.com/)
* [Solana Mobile Documentation](https://docs.solanamobile.com/) & [Mobile Wallet Adapter](https://solanamobile.com/wallets)
* [Expo Documentation](https://docs.expo.dev/)
