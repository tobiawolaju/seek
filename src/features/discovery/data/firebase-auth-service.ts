import { getAuth, signInWithCustomToken, signOut } from '@react-native-firebase/auth'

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
 * exists, `signInWithWalletProof` fails loudly with a configuration error.
 */

export type WalletProofSigner = (message: string) => Promise<string>

function authEndpoint(): string {
  const endpoint = process.env.EXPO_PUBLIC_WALLET_AUTH_URL
  if (!endpoint) {
    throw new Error(
      'Wallet authentication is not configured: set EXPO_PUBLIC_WALLET_AUTH_URL to the backend endpoint that verifies Sign-In-With-Solana signatures and returns a Firebase custom token.',
    )
  }
  return endpoint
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
  const endpoint = authEndpoint()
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
