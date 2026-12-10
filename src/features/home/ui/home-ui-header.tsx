import type { ReactNode } from 'react'
import { Text, View } from 'react-native'

export function HomeUiHeader({
  action,
  subtitle,
  title,
}: {
  action?: ReactNode
  subtitle?: string
  title: string
}) {
  return (
    <View className="flex-row items-end justify-between gap-3 px-5 pb-3">
      <View className="flex-1 gap-1">
        <Text className="text-3xl font-bold tracking-tight text-white">{title}</Text>
        {subtitle ? <Text className="text-sm leading-5 text-white/50">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  )
}
