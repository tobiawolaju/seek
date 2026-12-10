import Ionicons from '@expo/vector-icons/Ionicons'
import { ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'

const GREEN = '#14F195'
const PURPLE = '#9945FF'

const SAMPLE_SAVED = [
  { name: 'Kamino', symbol: 'KMNO', tag: 'DeFi', tint: GREEN },
  { name: 'Jupiter', symbol: 'JUP', tag: 'Aggregator', tint: PURPLE },
  { name: 'Helius', symbol: 'RPC', tag: 'Infra', tint: '#F59E0B' },
]

export function SavedFeatureEntry() {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top + 12 }}>
      <HomeUiHeader subtitle="Discoveries you bookmarked to explore later." title="Saved" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ gap: 12, paddingBottom: 130 + insets.bottom, paddingHorizontal: 20, paddingTop: 8 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${GREEN}22` }}>
            <Ionicons color={GREEN} name="bookmark" size={20} />
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">Save what you find</Text>
            <Text className="text-sm text-white/50">Tap the bookmark on any drop or token to keep it here.</Text>
          </View>
        </View>

        <Text className="mt-2 text-xs font-semibold uppercase tracking-widest text-white/40">Starter picks</Text>
        {SAMPLE_SAVED.map((item) => (
          <View
            key={item.symbol}
            className="flex-row items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
          >
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: `${item.tint}22` }}
            >
              <Text className="text-xs font-bold" style={{ color: item.tint }}>
                {item.symbol.slice(0, 3)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-white">{item.name}</Text>
              <Text className="text-xs text-white/45">{item.tag}</Text>
            </View>
            <Ionicons color="rgba(255,255,255,0.4)" name="chevron-forward" size={18} />
          </View>
        ))}
      </ScrollView>
    </View>
  )
}
