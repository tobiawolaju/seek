import { Text } from 'react-native'

import { m3, m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

/**
 * Full-width dark action button matching the wallet connect button style.
 * Used for the Map, Bookmarks and wallet disconnect actions.
 */
export function ShellUiActionButton({
  backgroundColor = m3.surfaceContainer,
  children,
  disabled = false,
  onPress,
  textColor = '#FFFFFF',
}: {
  backgroundColor?: string
  children: string
  disabled?: boolean
  onPress?: () => void
  textColor?: string
}) {
  return (
    <PressableScale
      onPress={disabled ? undefined : onPress}
      style={{
        alignItems: 'center',
        backgroundColor,
        borderRadius: m3Shape.cornerExtraLarge,
        justifyContent: 'center',
        minHeight: 58,
        opacity: disabled ? 0.45 : 1,
        paddingHorizontal: 20,
        paddingVertical: 18,
        width: '100%',
      }}
    >
      <Text style={{ color: textColor, fontSize: 16, fontWeight: '600' }}>{children}</Text>
    </PressableScale>
  )
}
