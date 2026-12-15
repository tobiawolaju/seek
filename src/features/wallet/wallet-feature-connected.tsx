import type { Account } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { SavedAssetRow } from '@/features/saved/ui/saved-asset-row'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatLamports } from '@/features/wallet/wallet-feature-balance'

function formatUsdValue(solAmount: number, price: number) {
  return `$${(solAmount * price).toLocaleString(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`
}

export function WalletFeatureConnected({ account }: { account: Account }) {
  const balance = useGetBalance(account.address)
  const assets = useSavedAssets()
  const solAsset = assets.find((asset) => asset.symbol === 'SOL')
  const lamports = balance.data?.value

  if (!solAsset) {
    return null
  }

  const amountText = lamports !== undefined ? formatLamports(lamports) : undefined
  const valueText =
    lamports !== undefined && solAsset.price != null
      ? formatUsdValue(Number(lamports) / 1_000_000_000, solAsset.price)
      : undefined

  return (
    <View style={{ gap: 16 }}>
      {/* Portfolio header: total USD balance. */}
      <View style={{ paddingTop: 4 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 34, fontWeight: '800' }}>{valueText ?? '$0.00'}</Text>
      </View>

      <SavedAssetRow amountText={amountText} item={solAsset} valueText={valueText} />
    </View>
  )
}
