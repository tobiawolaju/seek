import Ionicons from '@expo/vector-icons/Ionicons'
import { Account } from '@wallet-ui/react-native-kit'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'

export function WalletFeatureAccount({ account }: { account: Account }) {
  const label = account.label ?? 'Mobile wallet'
  const { tintColor } = useTheme()
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)

  return (
    <Card className="gap-2 p-5">
      <View className="flex-row items-center gap-2">
        <Ionicons color={tintColor} name="wallet-outline" size={22} />
        <Card.Title className="flex-1 text-xl font-bold">{label}</Card.Title>
      </View>
      <Card.Description className="leading-relaxed">
        {skrDomain ? `${skrDomain} · ${ellipsify(account.address)}` : ellipsify(account.address)}
      </Card.Description>
      {isSeekerVerified ? (
        <Chip className="self-start" color="success" size="sm" variant="soft">
          Seeker verified
        </Chip>
      ) : null}
    </Card>
  )
}
