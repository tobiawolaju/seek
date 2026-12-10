import { View } from 'react-native'
import { WebView } from 'react-native-webview'

import { createDropsMapHtml, type DropsMapCoords } from '@/features/drops/ui/drops-ui-map-html'

export function DropsUiMap({ coords }: { coords: DropsMapCoords }) {
  return (
    <View style={{ flex: 1 }}>
      <WebView
        domStorageEnabled
        javaScriptEnabled
        mixedContentMode="always"
        originWhitelist={['*']}
        source={{ html: createDropsMapHtml(coords) }}
        style={{ backgroundColor: '#0b0f0d', flex: 1 }}
      />
    </View>
  )
}
