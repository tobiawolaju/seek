import {
  isARSupportedOnDevice,
  ViroAmbientLight,
  ViroARScene,
  ViroARSceneNavigator,
  ViroDirectionalLight,
  ViroMaterials,
  ViroNode,
  ViroScene,
  ViroSceneNavigator,
  ViroSphere,
  ViroText,
} from '@reactvision/react-viro'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'

const GREEN = '#14F195'
const PURPLE = '#9945FF'

ViroMaterials.createMaterials({
  seekToken: {
    diffuseColor: PURPLE,
    lightingModel: 'PBR',
    metalness: 0.35,
    roughness: 0.25,
  },
})

function TokenContent() {
  return (
    <ViroNode position={[0, 0, -1.5]}>
      <ViroSphere materials={['seekToken']} radius={0.18} />
      <ViroText
        color={GREEN}
        position={[0, 0.42, 0]}
        style={{ fontFamily: 'Arial', fontSize: 28, height: 0.4, textAlign: 'center', width: 1.2 }}
        text="SEEK"
      />
    </ViroNode>
  )
}

function TokenARScene() {
  return (
    <ViroARScene>
      <ViroAmbientLight color="#ffffff" intensity={800} />
      <TokenContent />
    </ViroARScene>
  )
}

function TokenScene() {
  return (
    <ViroScene>
      <ViroAmbientLight color="#ffffff" intensity={800} />
      <ViroDirectionalLight color="#ffffff" direction={[0, -1, -1]} intensity={800} />
      <TokenContent />
    </ViroScene>
  )
}

export function TokenARScreen() {
  const [isARSupported, setIsARSupported] = useState<boolean | null>(null)

  useEffect(() => {
    let mounted = true

    isARSupportedOnDevice()
      .then(({ isARSupported: supported }) => {
        if (mounted) {
          setIsARSupported(supported)
        }
      })
      .catch(() => {
        if (mounted) {
          setIsARSupported(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  if (isARSupported === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={GREEN} />
      </View>
    )
  }

  if (isARSupported) {
    return <ViroARSceneNavigator initialScene={{ scene: TokenARScene }} style={styles.container} />
  }

  return <ViroSceneNavigator initialScene={{ scene: TokenScene }} style={styles.container} />
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loading: {
    alignItems: 'center',
    backgroundColor: '#000000',
    flex: 1,
    justifyContent: 'center',
  },
})
