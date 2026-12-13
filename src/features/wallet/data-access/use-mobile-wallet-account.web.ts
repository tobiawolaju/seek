import type { Address } from '@solana/kit'

/**
 * Web variant: MWA wallets are Android-native and `app-providers.web.tsx`
 * omits `MobileWalletProvider`, so there is never a connected account on
 * web. Display-only callers degrade to the disconnected state.
 */
export function useMobileWalletAccount(): Address | undefined {
  return undefined
}
