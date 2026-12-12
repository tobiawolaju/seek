import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { SavedAssetRow } from '@/features/saved/ui/saved-asset-row'
import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'
const RED = '#F87171'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const assets = useSavedAssets()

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

  return (
    <View className="gap-6">
      <WalletFeatureAccount account={account} />
      <WalletFeatureBalance account={account} />
      <View className="gap-3">
        <Text className="text-base font-semibold text-white">Assets</Text>
        {assets.map((item) => (
          <SavedAssetRow item={item} key={item.symbol} />
        ))}
      </View>
      <ShellUiActionButton disabled={isDisconnecting} onPress={() => void handleDisconnect()} textColor={RED}>
        Disconnect wallet
      </ShellUiActionButton>
    </View>
  )
}
