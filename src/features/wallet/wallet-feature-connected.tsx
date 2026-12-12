import type { Account } from '@wallet-ui/react-native-kit'
import { Image, Text, View } from 'react-native'

import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { PressableScale } from '@/features/shell/ui/pressable-scale'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatLamports } from '@/features/wallet/wallet-feature-balance'

const SOL_TINT = '#14F195'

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
  const amountText = lamports !== undefined ? formatLamports(lamports) : balance.isError ? 'Unable to load' : 'Loading…'
  const usdText =
    lamports !== undefined && solAsset?.price != null
      ? formatUsdValue(Number(lamports) / 1_000_000_000, solAsset.price)
      : null

  return (
    <PressableScale>
      <View className="flex-row items-center gap-3 rounded-2xl bg-white/[0.04] p-4">
        {solAsset?.image ? (
          <Image
            source={{ uri: solAsset.image }}
            style={{ backgroundColor: `${SOL_TINT}22`, borderRadius: 20, height: 40, width: 40 }}
          />
        ) : (
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: `${SOL_TINT}22` }}
          >
            <Text className="text-xs font-bold" style={{ color: SOL_TINT }}>
              SOL
            </Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="text-base font-semibold text-white">{amountText}</Text>
          {usdText ? <Text className="text-xs text-white/45">{usdText}</Text> : null}
        </View>
      </View>
    </PressableScale>
  )
}
