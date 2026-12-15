export type WalletProofSigner = (message: string) => Promise<string>

/**
 * Stub auth service (native Firebase SDK removed for the Expo 58 build):
 * wallet-verified Firebase sign-in is unavailable; the app runs on
 * bundled data + local wallet-keyed overlay state. See git history for
 * the previous @react-native-firebase implementation.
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
