import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { Account } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { DISCOVERABLE_ITEMS } from '@/features/discovery/data/discoverable-items'
import { useSavedAssets } from '@/features/saved/data-access/use-saved-assets'
import { SavedAssetRow } from '@/features/saved/ui/saved-asset-row'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { formatLamports } from '@/features/wallet/wallet-feature-balance'

/** Dummy Seek Points figure (off-chain for now), sourced from the discovery dummy data. */
const SEEK_POINTS_ITEM = DISCOVERABLE_ITEMS.find((item) => item.id === 'seek-points-balance')
const SEEK_POINTS_DISPLAY = SEEK_POINTS_ITEM ? SEEK_POINTS_ITEM.amountText.replace(/\s*pts$/i, '') : '1,240'

function formatUsdValue(solAmount: number, price: number) {
  return `$${(solAmount * price).toLocaleString(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`
}

/** Seek Points brand mark: yellow star on Seek-green, mirroring the map marker. */
function SeekPointIcon({ size }: { size: number }) {
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: '#4BCC00',
        borderRadius: size / 2,
        height: size,
        justifyContent: 'center',
        width: size,
      }}
    >
      <MaterialIcons color="#FFD60A" name="star" size={size * 0.62} />
    </View>
  )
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
      {/* Portfolio header: total balance, then Seek Points underneath. */}
      <View style={{ gap: 8, paddingTop: 4 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 34, fontWeight: '800' }}>{valueText ?? '$0.00'}</Text>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <SeekPointIcon size={20} />
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600' }}>
            {`${SEEK_POINTS_DISPLAY} Seek Points`}
          </Text>
        </View>
      </View>

      <SavedAssetRow amountText={amountText} item={solAsset} valueText={valueText} />

      {/* Seek Points as a portfolio asset row (dummy balance for now). */}
      <View
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(255,255,255,0.04)',
          borderRadius: 16,
          flexDirection: 'row',
          gap: 12,
          padding: 16,
        }}
      >
        <SeekPointIcon size={40} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Seek Points</Text>
          <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>SEEK · Rewards</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500' }}>{SEEK_POINTS_DISPLAY}</Text>
          <Text style={{ color: '#14F195', fontSize: 16, fontWeight: '600' }}>pts</Text>
        </View>
      </View>
    </View>
  )
}
