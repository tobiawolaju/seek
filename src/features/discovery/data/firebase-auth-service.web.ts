import type { WalletProofSigner } from '@/features/discovery/data/firebase-auth-service'

/**
 * Web stub: Firebase Auth (native SDK) is unavailable in the browser
 * preview, so wallet-verified Firebase sign-in is native-only.
 */

const WEB_UNSUPPORTED = 'Firebase wallet authentication is native-only (Android/iOS).'

export async function signInWithWalletProof(_input: {
  message: string
  signMessage: WalletProofSigner
  walletAddress: string
}): Promise<string> {
  throw new Error(WEB_UNSUPPORTED)
}

export function getWalletUid(): string | null {
  return null
}

export async function ensureDemoAuth(): Promise<string | null> {
  return null
}

export async function signOutFirebase(): Promise<void> {
  throw new Error(WEB_UNSUPPORTED)
}
