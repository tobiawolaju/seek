import type { ReactNode } from 'react'
import { Text, View } from 'react-native'

import { m3 } from '@/features/shell/data-access/material3'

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
        <Text style={{ color: m3.onSurface, fontSize: 28, fontWeight: '700', letterSpacing: -0.4 }}>{title}</Text>
        {subtitle ? (
          <Text style={{ color: m3.onSurfaceVariant, fontSize: 14, lineHeight: 20 }}>{subtitle}</Text>
        ) : null}
      </View>
      {action}
    </View>
  )
}
