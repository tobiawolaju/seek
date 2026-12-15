import { getAuth, signInAnonymously, signInWithCustomToken, signOut } from '@react-native-firebase/auth'

/**
 * Wallet-verified Firebase authentication.
 *
 * Identity model: the Solana wallet address IS the user id. The client
 * never asserts an address by itself — it proves ownership by signing a
 * server-issued nonce message with the wallet (Sign-In-With-Solana, see
 * `src/features/wallet/util/create-sign-in-payload.tsx`), sends
 * { walletAddress, message, signature } to our backend
 * (`EXPO_PUBLIC_WALLET_AUTH_URL`), and the backend verifies the signature
 * cryptographically and mints a Firebase custom token whose `uid` is the
 * wallet address. Database rules then trust `auth.uid` only.
 *
 * No Admin credentials ever ship in the app. Until the backend endpoint
 * exists (`EXPO_PUBLIC_WALLET_AUTH_URL` unset), demo mode falls back to
 * Firebase Anonymous Auth so public reads + optimistic user actions keep
 * working in the APK without a blocking configuration error; real Solana
 * transactions still go through MWA signing. Anonymous uids are NOT wallet
 * addresses — rules that require uid == wallet (record writes) will deny
 * those remote writes until SIWS custom-token auth is deployed, and the
 * store keeps the local overlay state regardless.
 */

export type WalletProofSigner = (message: string) => Promise<string>

/**
 * Demo-mode fallback: silently establish an anonymous Firebase session so
 * RTDB reads/writes are permitted by the deployed rules without a wallet
 * auth backend. Returns the anonymous uid, or null when unavailable
 * (e.g. Anonymous Auth provider disabled in the Firebase console).
 */
export async function ensureDemoAuth(): Promise<string | null> {
  const existing = getWalletUid()
  if (existing) return existing
  try {
    await signInAnonymously(getAuth())
    return getAuth().currentUser?.uid ?? null
  } catch {
    return null
  }
}

/**
 * Prove wallet ownership and sign in to Firebase.
 * Returns the authenticated uid (the full wallet address).
 */
export async function signInWithWalletProof({
  message,
  signMessage,
  walletAddress,
}: {
  message: string
  signMessage: WalletProofSigner
  walletAddress: string
}): Promise<string> {
  const endpoint = process.env.EXPO_PUBLIC_WALLET_AUTH_URL
  if (!endpoint) {
    // No SIWS backend yet (hackathon demo): anonymous fallback, no throw.
    const demoUid = await ensureDemoAuth()
    if (demoUid) return demoUid
    throw new Error(
      'Wallet authentication is not configured: set EXPO_PUBLIC_WALLET_AUTH_URL (or enable Anonymous Auth in Firebase).',
    )
  }
  const signature = await signMessage(message)
  const response = await fetch(endpoint, {
    body: JSON.stringify({ message, signature, walletAddress }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(`Wallet verification failed (HTTP ${response.status})`)
  }
  const payload = (await response.json()) as { customToken?: string }
  if (!payload.customToken) {
    throw new Error('Wallet verification response did not include a custom token')
  }
  await signInWithCustomToken(getAuth(), payload.customToken)
  const uid = getAuth().currentUser?.uid
  if (!uid) throw new Error('Firebase sign-in did not establish a session')
  return uid
}

/** The authenticated wallet address (Firebase uid), or null when signed out/unconfigured. */
export function getWalletUid(): string | null {
  try {
    return getAuth().currentUser?.uid ?? null
  } catch {
    return null
  }
}

/** Sign out of Firebase (does not disconnect the Solana wallet itself). */
export async function signOutFirebase(): Promise<void> {
  await signOut(getAuth())
}
