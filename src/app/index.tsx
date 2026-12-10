import { router } from 'expo-router'
import { useCallback } from 'react'

import { SplashFeatureScreen } from '@/features/splash/splash-feature-screen'

export default function Index() {
  const handleFinish = useCallback(() => {
    router.replace('/permissions')
  }, [])

  return <SplashFeatureScreen onFinish={handleFinish} />
}
