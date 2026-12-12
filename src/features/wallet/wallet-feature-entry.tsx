import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { View } from 'react-native'

import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureEntry() {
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

  if (!account) {
    return (
      <ShellUiPage contentClassName="flex-1 justify-end">
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      </ShellUiPage>
    )
  }

  // Same bottom slot as the Connect Wallet button: assets on top, spacer,
  // then the disconnect button anchored to the bottom of the page.
  return (
    <ShellUiPage contentClassName="flex-1">
      <WalletFeatureConnected account={account} />
      <View className="flex-1" />
      <ShellUiActionButton
        backgroundColor="#7F1D1D"
        disabled={isDisconnecting}
        onPress={() => void handleDisconnect()}
        textColor="#FFFFFF"
      >
        Disconnect wallet
      </ShellUiActionButton>
    </ShellUiPage>
  )
}
