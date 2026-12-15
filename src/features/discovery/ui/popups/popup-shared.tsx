import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import type { ComponentProps } from 'react'
import { Text, View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

export const POPUP_MUTED = 'rgba(255,255,255,0.55)'
export const POPUP_FAINT = 'rgba(255,255,255,0.45)'

/** Approximate distance from the map centre, derived from the item's offsets. */
export function formatDistance(item: DiscoverableItem): string {
  const meters = Math.sqrt(item.latOffset ** 2 + item.lngOffset ** 2) * 111_320
  if (meters < 1000) return `${Math.round(meters)} m away`
  return `${(meters / 1000).toFixed(1)} km away`
}

export function MetaRow({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof MaterialIcons>['name']
  label: string
  value: string
}) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 2 }}>
      <MaterialIcons color={POPUP_FAINT} name={icon} size={16} />
      <Text style={{ color: POPUP_FAINT, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 14, fontWeight: '500', marginLeft: 'auto' }}>
        {value}
      </Text>
    </View>
  )
}

/** Single primary action per popup: white pill, black label (Create-group style). */
export function PopupCTA({
  disabled = false,
  label,
  onPress,
}: {
  disabled?: boolean
  label: string
  onPress?: () => void
}) {
  return (
    <PressableScale
      onPress={disabled ? undefined : onPress}
      style={{ alignSelf: 'center', maxWidth: 420, width: '100%' }}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 999,
          opacity: disabled ? 0.5 : 1,
          paddingVertical: 14,
          width: '100%',
        }}
      >
        <Text style={{ color: '#000000', fontSize: 14, fontWeight: '700' }}>{label}</Text>
      </View>
    </PressableScale>
  )
}
