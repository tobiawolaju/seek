import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Uniwind } from 'uniwind'

import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    Uniwind.setTheme('dark')
  }, [])

  return (
    <View style={{ backgroundColor: '#050505', flex: 1 }}>
      {children}
      <ShellUiThemeStatusBar />
    </View>
  )
}
