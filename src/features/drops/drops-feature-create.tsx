import { View } from 'react-native'

import { DropsUiMap } from '@/features/drops/ui/drops-ui-map'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'

export function DropsFeatureCreate() {
  return (
    <View className="flex-1 bg-black">
      <DropsUiMap coords={null} />
      <HomeUiHeader floating showImages={false} subtitle="Drops around you" subtitleOpacity={0.7} textColor="#000000" title="Map" />
    </View>
  )
}
