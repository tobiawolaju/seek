import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Uniwind } from 'uniwind'

import { ClusterProvider } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'

const queryClient = new QueryClient()
const clusterConfig = createClusterProps()

/**
 * Web provider tree. Mirrors the native tree's data providers
 * (react-query + cluster) so shared screens/hooks work in web previews,
 * but intentionally omits `MobileWalletProvider` — MWA wallets are
 * Android-native. Display-only wallet reads go through
 * `useMobileWalletAccount`, whose web variant resolves to "disconnected".
 */
export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    Uniwind.setTheme('dark')
  }, [])

  return (
    <View style={{ backgroundColor: '#050505', flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ClusterProvider store={clusterConfig.store}>{children}</ClusterProvider>
      </QueryClientProvider>
      <ShellUiThemeStatusBar />
    </View>
  )
}
