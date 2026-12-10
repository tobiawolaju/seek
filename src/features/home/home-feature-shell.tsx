import { useRef, useState } from 'react'
import { View } from 'react-native'
import PagerView from 'react-native-pager-view'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ArFeatureCamera } from '@/features/ar/ar-feature-camera'
import { DropsFeatureCreate } from '@/features/drops/drops-feature-create'
import { HomeUiHeader } from '@/features/home/ui/home-ui-header'
import { HomeUiTabBar, type HomeTab } from '@/features/home/ui/home-ui-tab-bar'
import { SavedFeatureEntry } from '@/features/saved/saved-feature-entry'
import { WalletFeatureEntry } from '@/features/wallet/wallet-feature-entry'

const TABS: HomeTab[] = [
  { activeIcon: 'camera', icon: 'camera-outline', key: 'camera', label: 'Camera' },
  { activeIcon: 'wallet', icon: 'wallet-outline', key: 'wallet', label: 'Wallet' },
  { activeIcon: 'bookmark', icon: 'bookmark-outline', key: 'saved', label: 'Saved' },
  { activeIcon: 'add-circle', icon: 'add-circle-outline', key: 'create', label: 'Create' },
]

function HomeWalletPage() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top + 12 }}>
      <HomeUiHeader subtitle="Your SEEK identity, balance and activity." title="Wallet" />
      <View className="flex-1">
        <WalletFeatureEntry />
      </View>
    </View>
  )
}

export function HomeFeatureShell() {
  const insets = useSafeAreaInsets()
  const pager = useRef<PagerView>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  function goTo(index: number) {
    pager.current?.setPage(index)
    setActiveIndex(index)
  }

  return (
    <View className="flex-1 bg-black">
      <PagerView
        ref={pager}
        initialPage={0}
        overdrag
        style={{ flex: 1 }}
        onPageSelected={(event) => setActiveIndex(event.nativeEvent.position)}
      >
        <View key="camera" style={{ flex: 1 }}>
          <ArFeatureCamera />
        </View>
        <View key="wallet" style={{ flex: 1 }}>
          <HomeWalletPage />
        </View>
        <View key="saved" style={{ flex: 1 }}>
          <SavedFeatureEntry />
        </View>
        <View key="create" style={{ flex: 1 }}>
          <DropsFeatureCreate />
        </View>
      </PagerView>

      <HomeUiTabBar activeIndex={activeIndex} bottomInset={insets.bottom} onSelect={goTo} tabs={TABS} />
    </View>
  )
}
