import { Image, Linking, Pressable, Text, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const COINGECKO_URL = 'https://www.coingecko.com?utm_source=seeker_app&utm_medium=referral'
// Official CoinGecko logo (from coingecko.com favicon set).
const COINGECKO_LOGO = require('../../../../assets/images/coingecko-logo.png')

export type CoinGeckoAttributionPlacement = 'abovePopup' | 'inline' | 'popup' | 'screen'

/**
 * CoinGecko attribution badge (required wherever CoinGecko data is shown):
 * "Data powered by CoinGecko" with the CoinGecko logo, tappable to
 * coingecko.com. No border; the logo has a 5% border radius.
 *
 * Placement is fixed, never inline flow:
 * - `screen` (default): top-left corner of the screen (below the safe-area
 *   inset) — render it as a direct child of the screen root.
 * - `popup`: top-right corner of the nearest positioned ancestor (the popup
 *   root) — visible without covering the popup title; render it as a direct
 *   child of the popup.
 * - `abovePopup`: floating just above a 50%-open bottom sheet (top edge at
 *   ~45% of the window height) — render inside the sheet's full-screen root.
 * - `inline`: static flow position (legacy).
 */
export function CoinGeckoAttribution({
  placement = 'screen',
  size = 'md',
  textColor = 'rgba(255,255,255,0.85)',
}: {
  placement?: CoinGeckoAttributionPlacement
  size?: 'md' | 'sm'
  textColor?: string
}) {
  const insets = useSafeAreaInsets()
  const { height: windowHeight } = useWindowDimensions()
  const small = size === 'sm'
  const logoSize = small ? 16 : 20

  const positionStyle =
    placement === 'screen'
      ? ({ left: 12, position: 'absolute', top: insets.top + 8, zIndex: 60 } as const)
      : placement === 'abovePopup'
        ? ({
            alignItems: 'center',
            left: 0,
            position: 'absolute',
            right: 0,
            top: windowHeight * 0.45,
            zIndex: 60,
          } as const)
        : placement === 'popup'
          ? ({ position: 'absolute', right: 0, top: 0, zIndex: 60 } as const)
          : ({ alignSelf: 'flex-start' } as const)

  return (
    <Pressable
      accessibilityLabel="Data powered by CoinGecko — open coingecko.com"
      accessibilityRole="link"
      hitSlop={6}
      onPress={() => void Linking.openURL(COINGECKO_URL)}
      style={[
        positionStyle,
        {
          alignItems: 'center',
          borderRadius: 999,
          flexDirection: 'row',
          gap: small ? 5 : 7,
        },
      ]}
    >
      <Image
        source={COINGECKO_LOGO}
        style={{ borderRadius: logoSize * 0.05, height: logoSize, width: logoSize }}
        resizeMode="contain"
      />
      <Text style={{ color: textColor, fontSize: small ? 10 : 12, fontWeight: '600' }}>Data powered by CoinGecko</Text>
    </Pressable>
  )
}
