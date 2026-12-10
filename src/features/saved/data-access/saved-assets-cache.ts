import { createMMKV } from 'react-native-mmkv'

const storage = createMMKV({ id: 'seek-cache' })
const STORAGE_KEY = 'saved-assets:v1'

export function readSavedAssetsCache() {
  return storage.getString(STORAGE_KEY) ?? null
}

export function writeSavedAssetsCache(value: string) {
  storage.set(STORAGE_KEY, value)
}
