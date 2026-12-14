import { useMobileWallet } from '@wallet-ui/react-native-kit'

/**
 * Native wallet connect action (Mobile Wallet Adapter). The web provider
 * tree intentionally omits `MobileWalletProvider`, so the web variant
 * resolves to `null` and callers render no connect affordance there.
 */
export function useWalletConnect(): (() => Promise<unknown>) | null {
  const { connect } = useMobileWallet()
  return connect
}
