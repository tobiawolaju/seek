import type { ReactNode } from 'react'
import { View } from 'react-native'

export type HomeUiPagerProps = {
  index: number
  onIndexChange: (index: number) => void
  pages: ReactNode[]
  scrollEnabled?: boolean
}

export function HomeUiPager({ index, pages }: HomeUiPagerProps) {
  return <View style={{ flex: 1, overflow: 'hidden' }}>{pages[index] ?? null}</View>
}
