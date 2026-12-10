import { View } from 'react-native'

import { DropsUiMap } from '@/features/drops/ui/drops-ui-map'

export function DropsFeatureCreate() {
  return (
    <View className="flex-1 bg-black">
      <DropsUiMap coords={null} />
    </View>
  )
}
