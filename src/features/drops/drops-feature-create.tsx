import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DropsUiMap } from '@/features/drops/ui/drops-ui-map'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'

export function DropsFeatureCreate() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black">
      <DropsUiMap coords={null} />
      <HomeUiHeader
        floating
        showImages={false}
        subtitle="Drops around you"
        subtitleOpacity={0.7}
        textColor="#000000"
        title="Map"
      />
      <View
        pointerEvents="box-none"
        style={{
          bottom: insets.bottom + 82,
          left: 12,
          position: 'absolute',
          right: 12,
        }}
      >
        <ShellUiActionButton>Place item</ShellUiActionButton>
      </View>
    </View>
  )
}
