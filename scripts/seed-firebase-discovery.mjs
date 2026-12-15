// Idempotent GeoDrop discovery seed for Firebase Realtime Database.
//
// Default behavior is DRY-RUN: it prints exactly what would be written.
// Pass --apply with FIREBASE_DATABASE_URL and FIREBASE_TOKEN set to write:
//
//   $env:FIREBASE_DATABASE_URL = 'https://<project>-default-rtdb.firebaseio.com'
//   $env:FIREBASE_TOKEN = '<token for an identity allowed to write seeds>'
//   node scripts/seed-firebase-discovery.mjs --apply
//
// Writes are PUTs keyed by stable record id, so re-running never duplicates
// records and never touches /users/** (user interactions are preserved).
// Note replies are seeded under /notes/{noteId}/replies/{replyId} and
// stripped from the public record metadata, matching the app's read paths.
//
// Rules note: production rules only allow a record's creator (auth.uid ==
// creatorWallet) to write it. Seeding demo records therefore needs either
// a temporary permissive deploy (revert immediately after) or a server-side
// Admin SDK run with a service-account key kept OUTSIDE this repo. Never
// put Admin credentials in the app or commit them.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'backups/discoverable-items.firebase.json')
const apply = process.argv.includes('--apply')

const records = JSON.parse(readFileSync(SOURCE, 'utf8'))
if (!Array.isArray(records) || records.length < 16 || records.length > 30) {
  throw new Error(`expected the upgraded backup with 16-30 pivot/Singapore records at ${SOURCE}`)
}

const baseUrl = process.env.FIREBASE_DATABASE_URL?.replace(/\/$/, '')
const token = process.env.FIREBASE_TOKEN
if (apply && (!baseUrl || !token)) {
  throw new Error('FIREBASE_DATABASE_URL and FIREBASE_TOKEN are required with --apply (see header comment)')
}

async function put(path, value) {
  const url = `${baseUrl}/${path}.json?auth=${encodeURIComponent(token)}`
  const response = await fetch(url, {
    body: JSON.stringify(value),
    headers: { 'Content-Type': 'application/json' },
    method: 'PUT',
  })
  if (!response.ok) {
    throw new Error(`PUT ${path} failed: HTTP ${response.status} ${await response.text()}`)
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
