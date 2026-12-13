import { parseCacheValue, stringifyCacheValue } from './cache-json'
import { createClusterStore, type ClusterStore } from '@/features/cluster/data-access/cluster-store'
import type { SyncCache } from '@/features/cluster/data-access/sync-cache'

export const APP_CLUSTER_STORAGE_KEY = 'wallet-ui:cluster'

/**
 * Web variant of the cluster configuration. The native version persists via
 * MMKV (`react-native-mmkv`), which has no web implementation; on web the
 * same `SyncCache` contract is backed by `localStorage` instead, so shared
 * components using `useAppCluster`/`useGetBalance` work in web previews.
 */
class LocalStorageCache<T> implements SyncCache<T> {
  constructor(private readonly storageKey: string) {}

  clear() {
    try {
      localStorage.removeItem(this.storageKey)
    } catch {
      // storage unavailable (private mode etc.) — cache is best-effort
    }
  }

  get(): T | undefined {
    try {
      const cached = localStorage.getItem(this.storageKey)
      return cached ? parseCacheValue<T>(this.storageKey, cached) : undefined
    } catch {
      return undefined
    }
  }

  set(value: T) {
    try {
      localStorage.setItem(this.storageKey, stringifyCacheValue(value))
    } catch {
      // storage unavailable (private mode etc.) — cache is best-effort
    }
  }
}

export interface ClusterProviderConfig {
  store: ClusterStore
}

export function createClusterProps(): ClusterProviderConfig {
  const store = createClusterStore({
    cache: new LocalStorageCache(APP_CLUSTER_STORAGE_KEY),
  })
  return { store }
}
