// Idempotent GeoDrop discovery seed for Firebase Realtime Database.
//
// Default behavior is DRY-RUN: it prints exactly what would be written.
// Pass --apply to write. Server-side write credentials (never logged,
// never committed, never EXPO_PUBLIC_*):
//   1. Firebase Admin SDK — a service-account JSON in firebase/*adminsdk*.json
//      (git-ignored, local only) or $FIREBASE_SERVICE_ACCOUNT_JSON. Bypasses
//      rules. Requires `npm i -D firebase-admin` (devDependency below).
//   2. Legacy RTDB secret — $FIREBASE_DATABASE_SECRET / $FIREBASE_TOKEN
//      (env or local .env), sent as ?auth= on REST PUTs.
//   node scripts/seed-firebase-discovery.mjs --apply
//
// Writes are keyed by stable record id, so re-running never duplicates
// records and never touches /users/** (user interactions are preserved).
// Note replies are seeded under /notes/{noteId}/replies/{replyId} and
// stripped from the public record metadata, matching the app's read paths.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'backups/discoverable-items.firebase.json')
const apply = process.argv.includes('--apply')

const records = JSON.parse(readFileSync(SOURCE, 'utf8'))
if (!Array.isArray(records) || records.length < 16 || records.length > 30) {
  throw new Error(`expected the upgraded backup with 16-30 pivot/Singapore records at ${SOURCE}`)
}

function readLocalEnv(name) {
  try {
    const text = readFileSync(join(ROOT, '.env'), 'utf8')
    return new RegExp(`^${name}=(.*)$`, 'm').exec(text)?.[1].trim()
  } catch {
    return undefined
  }
}

function resolveDatabaseUrl() {
  const fromEnv =
    process.env.FIREBASE_DATABASE_URL ||
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ||
    readLocalEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL')
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  try {
    const parsed = JSON.parse(readFileSync(join(ROOT, 'firebase/google-services.json'), 'utf8'))
    return parsed?.project_info?.firebase_url?.replace(/\/$/, '') || null
  } catch {
    return null
  }
}

const baseUrl = resolveDatabaseUrl()
const dbSecret =
  process.env.FIREBASE_DATABASE_SECRET ||
  process.env.FIREBASE_TOKEN ||
  readLocalEnv('FIREBASE_DATABASE_SECRET') ||
  readLocalEnv('FIREBASE_TOKEN') ||
  ''

// Preferred server-side path: Firebase Admin SDK (bypasses rules, local key only).
let adminDb = null
if (apply) {
  try {
    let serviceAccount = null
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    } else {
      const firebaseDir = join(ROOT, 'firebase')
      const file =
        process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
        (existsSync(firebaseDir)
          ? readdirSync(firebaseDir).find((name) => name.includes('adminsdk') && name.endsWith('.json'))
          : null)
      if (file) serviceAccount = JSON.parse(readFileSync(join(firebaseDir, file), 'utf8'))
    }
    if (serviceAccount && baseUrl) {
      const { cert, initializeApp } = await import('firebase-admin/app')
      const { getDatabase } = await import('firebase-admin/database')
      initializeApp({ credential: cert(serviceAccount), databaseURL: baseUrl })
      adminDb = getDatabase()
      console.log('auth: firebase-admin service account (server-side only)')
    }
  } catch (error) {
    console.log(`admin SDK unavailable (${String(error?.message || error).slice(0, 120)}); falling back to REST secret`)
  }
}

if (apply && !baseUrl) {
  throw new Error(
    'No RTDB URL resolved: set FIREBASE_DATABASE_URL/EXPO_PUBLIC_FIREBASE_DATABASE_URL or place firebase/google-services.json.',
  )
}
if (apply && !adminDb && !dbSecret) {
  throw new Error(
    'No write credentials: set FIREBASE_DATABASE_SECRET/FIREBASE_TOKEN (env or local .env), or keep an *adminsdk*.json in firebase/ with firebase-admin installed (npm i -D firebase-admin).',
  )
}

async function put(path, value) {
  if (adminDb) {
    await adminDb.ref(path).set(value)
    return
  }
  const url = `${baseUrl}/${path}.json${dbSecret ? `?auth=${encodeURIComponent(dbSecret)}` : ''}`
  const response = await fetch(url, {
    body: JSON.stringify(value),
    headers: { 'Content-Type': 'application/json' },
    method: 'PUT',
  })
  if (!response.ok) {
    throw new Error(`PUT ${path} failed: HTTP ${response.status}`)
  }
}

let writes = 0
for (const record of records) {
  const { metadata, ...publicRecord } = record
  const recordToWrite = { ...publicRecord, metadata: { ...metadata } }
  const replies = metadata?.replies ?? []
  delete recordToWrite.metadata.replies

  if (!apply) {
    console.log(`PUT /discoverables/${record.id} (${record.category})`)
    for (const reply of replies) console.log(`PUT /notes/${record.id}/replies/${reply.id}`)
    writes += 1 + replies.length
    continue
  }
  await put(`discoverables/${record.id}`, recordToWrite)
  for (const reply of replies) {
    await put(`notes/${record.id}/replies/${reply.id}`, reply)
  }
  writes += 1 + replies.length
  console.log(`seeded ${record.id}`)
}

console.log(
  apply
    ? `seed complete: ${writes} writes across ${records.length} records (idempotent PUTs)`
    : `dry-run: would perform ${writes} writes across ${records.length} records (re-run with --apply to write)`,
)
