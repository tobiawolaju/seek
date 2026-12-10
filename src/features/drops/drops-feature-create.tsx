import Ionicons from '@expo/vector-icons/Ionicons'
import * as Location from 'expo-location'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeUiHeader } from '@/features/home/ui/home-ui-header'

const GREEN = '#14F195'
const PURPLE = '#9945FF'

type Coords = { latitude: number; longitude: number }

const GRID_LINES = Array.from({ length: 9 }, (_, i) => i)

export function DropsFeatureCreate() {
  const insets = useSafeAreaInsets()
  const [coords, setCoords] = useState<Coords | null>(null)
  const [status, setStatus] = useState<'idle' | 'locating' | 'ready' | 'denied'>('idle')

  useEffect(() => {
    let active = true

    async function locate() {
      setStatus('locating')
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!active) return
      if (!permission.granted) {
        setStatus('denied')
        return
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      if (!active) return
      setCoords({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setStatus('ready')
    }

    locate().catch(() => active && setStatus('denied'))

    return () => {
      active = false
    }
  }, [])

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top + 12 }}>
      <HomeUiHeader subtitle="Pick a spot on the map to hide a token drop for others to find." title="Create" />

      <View className="mx-4 flex-1 overflow-hidden rounded-3xl border border-white/10" style={{ backgroundColor: '#07130D' }}>
        <View className="absolute inset-0">
          {GRID_LINES.map((i) => (
            <View
              key={`v-${i}`}
              className="absolute top-0 bottom-0 bg-white/[0.045]"
              style={{ left: `${(i / (GRID_LINES.length - 1)) * 100}%`, width: 1 }}
            />
          ))}
          {GRID_LINES.map((i) => (
            <View
              key={`h-${i}`}
              className="absolute left-0 right-0 bg-white/[0.045]"
              style={{ top: `${(i / (GRID_LINES.length - 1)) * 100}%`, height: 1 }}
            />
          ))}
          <View className="absolute -left-16 top-10 h-48 w-48 rounded-full" style={{ backgroundColor: `${PURPLE}33` }} />
          <View className="absolute -right-10 bottom-16 h-40 w-40 rounded-full" style={{ backgroundColor: `${GREEN}26` }} />
        </View>

        <View className="absolute left-6 top-1/4">
          <Ionicons color={GREEN} name="location" size={30} />
        </View>
        <View className="absolute right-10 top-1/3">
          <Ionicons color={PURPLE} name="location" size={26} />
        </View>
        <View className="absolute bottom-1/3 left-1/2">
          <Ionicons color="#F59E0B" name="location" size={24} />
        </View>

        <View className="absolute left-1/2 top-1/2 -ml-3 -mt-3 items-center justify-center">
          <View className="h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: `${GREEN}22` }}>
            <View className="h-3.5 w-3.5 rounded-full border-2 border-white" style={{ backgroundColor: GREEN }} />
          </View>
        </View>

        <View className="absolute left-3 top-3 flex-row items-center gap-2 rounded-full bg-black/60 px-3 py-1.5">
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: status === 'ready' ? GREEN : status === 'denied' ? '#EF4444' : '#F59E0B' }}
          />
          <Text className="text-[11px] font-medium text-white/80">
            {status === 'ready' && coords
              ? `${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`
              : status === 'denied'
                ? 'Location off'
                : 'Locating you'}
          </Text>
        </View>

        <Pressable className="absolute bottom-4 right-4 h-12 w-12 items-center justify-center rounded-full bg-black/60">
          <Ionicons color={GREEN} name="navigate" size={22} />
        </Pressable>
      </View>

      <View
        className="mx-4 mt-4 gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-4"
        style={{ marginBottom: 118 + insets.bottom }}
      >
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${GREEN}22` }}>
            <Ionicons color={GREEN} name="cube-outline" size={22} />
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-white">No drop selected</Text>
            <Text className="text-xs text-white/50">Choose a spot to configure token, amount and radius.</Text>
          </View>
        </View>
        <Pressable className="items-center rounded-2xl py-3.5" style={{ backgroundColor: GREEN }}>
          <Text className="text-sm font-semibold text-black">Place a drop</Text>
        </Pressable>
      </View>
    </View>
  )
}
