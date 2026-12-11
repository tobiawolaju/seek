import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import PagerView from 'react-native-pager-view'

export type HomeUiPagerProps = {
  index: number
  onIndexChange: (index: number) => void
  pages: ReactNode[]
  scrollEnabled?: boolean
}

export function HomeUiPager({ index, onIndexChange, pages, scrollEnabled = true }: HomeUiPagerProps) {
  const pager = useRef<PagerView>(null)

  useEffect(() => {
    pager.current?.setPage(index)
  }, [index])

  return (
    <PagerView
      ref={pager}
      initialPage={index}
      overdrag
      scrollEnabled={scrollEnabled}
      style={{ flex: 1 }}
      onPageSelected={(event) => onIndexChange(event.nativeEvent.position)}
    >
      {pages.map((page, pageIndex) => (
        <View key={pageIndex} style={{ flex: 1 }}>
          {page}
        </View>
      ))}
    </PagerView>
  )
}
