import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Text, View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { redeemSponsored } from '@/features/discovery/data/discoverable-store'
import { MetaRow, POPUP_MUTED, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'

const SPONSORED_ORANGE = '#FB923C'

/** Sponsored popup: unmistakably an ad unit, never organic content. */
export function SponsoredPopup({ item }: { item: Extract<DiscoverableItem, { category: 'sponsored' }> }) {
  const meta = item.metadata
  const redeemed = meta.redeemed === true

  return (
    <View style={{ gap: 16 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
        <MaterialIcons color={SPONSORED_ORANGE} name="campaign" size={15} />
        <Text style={{ color: SPONSORED_ORANGE, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 }}>
          SPONSORED
        </Text>
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ color: SPONSORED_ORANGE, fontSize: 26, fontWeight: '800' }}>{meta.offer}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 22 }}>{meta.description}</Text>
      </View>

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <MetaRow icon="account-balance-wallet" label="Sponsor" value={meta.sponsor} />
        <MetaRow icon="local-offer" label="Availability" value={meta.availability} />
        <MetaRow icon="schedule" label="Ends" value={meta.expiresText} />
      </View>

      {meta.terms ? (
        <Text style={{ color: POPUP_MUTED, fontSize: 12, fontStyle: 'italic' }}>{meta.terms}</Text>
      ) : null}

      <PopupCTA
        disabled={redeemed}
        label={redeemed ? 'Redeemed' : meta.ctaLabel}
        onPress={() => redeemSponsored(item.id)}
      />
    </View>
  )
}
