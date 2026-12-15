import { Linking, Pressable, Text, View } from 'react-native'

const COINGECKO_URL = 'https://www.coingecko.com?utm_source=seeker_app&utm_medium=referral'

/**
 * CoinGecko attribution pill (required wherever CoinGecko data is shown):
 * "Data powered by CoinGecko", tappable to coingecko.com.
 * `sm` fits tight cards/rows; `md` is the standard size.
 */
export function CoinGeckoAttribution({ size = 'md' }: { size?: 'md' | 'sm' }) {
  const small = size === 'sm'

  return (
    <Pressable
      accessibilityLabel="Data powered by CoinGecko — open coingecko.com"
      accessibilityRole="link"
      hitSlop={6}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
      style={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderColor: 'rgba(255,255,255,0.14)',
        borderRadius: 999,
        borderWidth: 1,
        flexDirection: 'row',
        gap: small ? 5 : 7,
        paddingHorizontal: small ? 8 : 10,
        paddingVertical: small ? 4 : 6,
      }}
    >
      {/* CoinGecko badge mark */}
      <View
        style={{
          alignItems: 'center',
          backgroundColor: '#8DC647',
          borderRadius: 999,
          height: small ? 14 : 17,
          justifyContent: 'center',
          width: small ? 14 : 17,
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: small ? 7 : 8, fontWeight: '800' }}>CG</Text>
      </View>
      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: small ? 10 : 12, fontWeight: '600' }}>
        Data powered by CoinGecko
      </Text>
    </Pressable>
  )
}
