# Firebase Realtime Database — GeoDrop discovery

Firebase is the target single source of truth for public discovery records
(`/discoverables`), note threads (`/notes`), and per-wallet data
(`/users/{walletAddress}/…`). The app code is wired for it
(`src/features/discovery/data/firebase-discovery-service.ts`); going live
needs the project-side steps below. Until `EXPO_PUBLIC_FIREBASE_DATABASE_URL`
is set, the app runs in explicit bundled dev mode (demo JSON) — see
`discoverable-data-source.ts`. There is no silent fallback once Firebase is
configured: load failures surface as store `error` state.

## One-time project setup

1. Create a Firebase project with Realtime Database (start in locked/test
   mode off; deploy the rules from this folder immediately).
2. Add an Android app with package `app.seek.mobile`; download
   `google-services.json` into the repo root and set
   `"googleServicesFile": "./google-services.json"` under `android` in
   `app.json` before the next EAS build (native Firebase fails to build
   without it).
3. Deploy rules: `firebase deploy --only database` (uses `firebase.json`).
4. Backend wallet auth (required before any authenticated writes):
   - Endpoint: `EXPO_PUBLIC_WALLET_AUTH_URL` (e.g. `https://seek-api…/auth/wallet`).
   - Contract: `POST { walletAddress, message, signature }` where the client
     signed the server-issued SIWS message (see
     `src/features/wallet/util/create-sign-in-payload.tsx`). Verify the
     signature server-side, then return `{ customToken }` minted with the
     Admin SDK and `uid = walletAddress`. Keep the service-account key on
     the server only — never in this repo or the app.
5. Set EAS env (preview profile): `EXPO_PUBLIC_FIREBASE_DATABASE_URL`,
   `EXPO_PUBLIC_WALLET_AUTH_URL`.
6. Seed the 21 demo records (idempotent):
   `node scripts/seed-firebase-discovery.mjs` (dry-run), then `--apply`
   with `FIREBASE_DATABASE_URL` + a seed-capable `FIREBASE_TOKEN`
   (see the seed script header about rules vs Admin SDK).
7. Verify in the Firebase console: 21 records under `/discoverables`,
   replies under `/notes`, indexes on `category`/`status`/`createdAt`.

## Data layout

```
/discoverables/{itemId}            public records, all six categories
/notes/{noteId}/replies/{replyId}  NoteReply records
/notes/{noteId}/votes/{wallet}     { voteType, updatedAt }
/users/{wallet}/profile            { walletAddress, createdAt }
/users/{wallet}/seekPoints         { balance, level, progress, streakDays }
/users/{wallet}/savedItems/{id}    { savedAt }
/users/{wallet}/preferences        client preferences
/notifications/{wallet}/{id}       { type, itemId, createdAt, read }
```

Rules (`database.rules.json`): public records and note threads are readable
by everyone; a record is writable only by its `creatorWallet`; replies only
by their `authorWallet`; votes/saved/profile/notifications only by the
owner (`auth.uid == walletAddress`). The Firebase `uid` IS the wallet
address (custom-token auth), so rules never trust a client-supplied address.

## Local backups (outside the app bundle, git-ignored)

- `backups/discoverable-items.original.json` — verbatim pre-migration demo JSON.
- `backups/discoverable-items.firebase.json` — upgraded Firebase-ready records.

Regenerate/validate: `node scripts/migrate-discovery-to-firebase-json.mjs`.
