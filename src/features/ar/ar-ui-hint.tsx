import { Text, View } from 'react-native'

export function ArUiHint({ text }: { text: string }) {
  return (
    <View className="absolute bottom-24 left-4 right-4 items-center" pointerEvents="none">
      <Text className="rounded-full bg-black/60 px-4 py-2 text-center text-sm text-white/80">{text}</Text>
    </View>
  )
}
