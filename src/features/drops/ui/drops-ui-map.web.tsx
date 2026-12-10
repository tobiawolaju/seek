import { createElement } from 'react'
import { View } from 'react-native'

import { createDropsMapHtml, type DropsMapCoords } from '@/features/drops/ui/drops-ui-map-html'

export function DropsUiMap({ coords }: { coords: DropsMapCoords }) {
  const html = createDropsMapHtml(coords)

  return (
    <View style={{ flex: 1 }}>
      {createElement('iframe', {
        srcDoc: html,
        style: { border: '0', height: '100%', width: '100%' },
        title: 'OpenStreetMap preview',
      })}
    </View>
  )
}
