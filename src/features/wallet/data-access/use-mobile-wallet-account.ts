import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

/**
 * Connected mobile-wallet address, or `undefined` when no wallet is
 * connected. Native-only: the web provider tree intentionally omits
 * `MobileWalletProvider` (MWA is Android-native), so display-only callers
 * must use this platform-split hook instead of `useMobileWallet` directly —
 * the web variant below resolves on web builds.
 */
export function useMobileWalletAccount(): Address | undefined {
  const { account } = useMobileWallet()
  return account?.address
}
