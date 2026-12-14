/**
 * Web variant: MWA wallets are Android-native and `app-providers.web.tsx`
 * omits `MobileWalletProvider`, so there is no connect action on web.
 */
export function useWalletConnect(): (() => Promise<unknown>) | null {
  return null
}
