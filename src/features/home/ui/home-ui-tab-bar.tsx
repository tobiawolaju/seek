import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'

export type HomeTab = {
  activeIcon: ComponentProps<typeof Ionicons>['name']
  icon: ComponentProps<typeof Ionicons>['name']
  key: string
  label: string
}

const GREEN = '#14F195'
const MUTED = 'rgba(255,255,255,0.55)'

export function HomeUiTabBar({
  activeIndex,
  bottomInset,
  onSelect,
  tabs,
}: {
  activeIndex: number
  bottomInset: number
  onSelect: (index: number) => void
  tabs: HomeTab[]
}) {
  return (
    <View
      pointerEvents="box-none"
      style={{ paddingBottom: Math.max(bottomInset, 10) }}
      className="absolute bottom-0 left-0 right-0"
    >
      <View className="mx-4 flex-row rounded-3xl border border-white/10 bg-black/85 px-2 py-2">
        {tabs.map((tab, index) => {
          const active = index === activeIndex
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(index)}
              className="flex-1 items-center gap-1 rounded-2xl py-2"
            >
              <Ionicons color={active ? GREEN : MUTED} name={active ? tab.activeIcon : tab.icon} size={24} />
              <Text className="text-[11px] font-medium" style={{ color: active ? GREEN : MUTED }}>
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
