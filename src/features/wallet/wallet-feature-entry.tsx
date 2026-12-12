import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureEntry() {
  const insets = useSafeAreaInsets()
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)

  async function handleDisconnect() {
    if (isDisconnecting) {
      return
    }

    setIsDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await wallet.disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsDisconnecting(false)
    }
  }

  // Both buttons float in the same bottom slot as the Bookmarks/Map action
  // buttons: full-width above the tab bar, locked in place.
  const barStyle = {
    bottom: insets.bottom + 82,
    left: 12,
    position: 'absolute' as const,
    right: 12,
  }

  if (!account) {
    return (
      <View className="flex-1">
        <ShellUiPage>{null}</ShellUiPage>
        <View pointerEvents="box-none" style={barStyle}>
          <WalletUiConnectButton connect={connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        </View>
      </View>
    )
  }

  return (
    <View className="flex-1">
      <ShellUiPage contentContainerClassName="pb-40">
        <WalletFeatureConnected account={account} />
      </ShellUiPage>
      <View pointerEvents="box-none" style={barStyle}>
        <ShellUiActionButton
          backgroundColor="#7F1D1D"
          disabled={isDisconnecting}
          onPress={() => void handleDisconnect()}
          textColor="#FFFFFF"
        >
          Disconnect wallet
        </ShellUiActionButton>
      </View>
    </View>
  )
}
