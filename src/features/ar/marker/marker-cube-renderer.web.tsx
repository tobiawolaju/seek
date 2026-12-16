import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import * as THREE from 'three'

import { FOCAL_FACTOR } from '@/features/ar/marker/marker-pose'
import {
  applyPose,
  buildMarkerContent,
  createSceneEnvironment,
  disposeEntry,
  type MarkerSceneEntry,
} from '@/features/ar/marker/marker-scene'
import type { ActiveMarker } from '@/features/ar/marker/marker-session'

/**
 * Browser counterpart of the expo-gl marker renderer, for iterating on pose
 * and rendering in the web preview without rebuilding the APK. Same scene,
 * content builders, intrinsics handling and pose source as native.
 */
export function MarkerCubeRenderer({
  active = true,
  getExposure,
  getMarkers,
  onCardPress,
}: {
  active?: boolean
  getExposure?: () => number
  getMarkers: () => ActiveMarker[]
  /** Fired when the in-scene spot label sprite is clicked (web preview). */
  onCardPress?: () => void
}) {
  const hostRef = useRef<HTMLElement | null>(null)
  const activeRef = useRef(active)
  const getExposureRef = useRef(getExposure)
  const onCardPressRef = useRef(onCardPress)

  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    getExposureRef.current = getExposure
  }, [getExposure])

  useEffect(() => {
    onCardPressRef.current = onCardPress
  }, [onCardPress])

  useEffect(() => {
    const host = hostRef.current
    if (!host) {
      return
    }

    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
    host.appendChild(canvas)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, canvas })
    } catch (error) {
      console.error('MarkerCubeRenderer (web): failed to create Three.js renderer', error)
      host.removeChild(canvas)
      return
    }
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    const envTexture = createSceneEnvironment(renderer)
    scene.environment = envTexture
    const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 100)

    // Clicking the in-scene spot label (Pay Now / Pick Up) fires onCardPress.
    const raycaster = new THREE.Raycaster()
    const onCanvasClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(pointer, camera)
      const labels: THREE.Object3D[] = []
      scene.traverse((object) => {
        if (object.name === 'spotLabel') labels.push(object)
      })
      if (raycaster.intersectObjects(labels, false).length > 0) {
        onCardPressRef.current?.()
        return
      }
      // Fallback: screen-space distance to the label centre (sprite raycast
      // can miss when the label is scaled/rotated in the web preview).
      for (const label of labels) {
        const projected = new THREE.Vector3()
        label.getWorldPosition(projected).project(camera)
        const sx = ((projected.x + 1) / 2) * rect.width
        const sy = ((1 - projected.y) / 2) * rect.height
        const dx = event.clientX - rect.left - sx
        const dy = event.clientY - rect.top - sy
        if (dx * dx + dy * dy < 90 * 90) {
          onCardPressRef.current?.()
          return
        }
      }
    }
    canvas.addEventListener('click', onCanvasClick)

    scene.add(new THREE.AmbientLight(0xffffff, 0.35))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6)
    keyLight.position.set(3, 4, 5)
    scene.add(keyLight)

    const entries = new Map<string, MarkerSceneEntry>()
    let frameId = 0
    let lastWidth = 0
    let lastHeight = 0
    let lastFov = 0

    const render = () => {
      frameId = requestAnimationFrame(render)

      const width = host.clientWidth
      const height = host.clientHeight
      if (width <= 0 || height <= 0) {
        return
      }

      const markers = getMarkers()
      const timeS = Date.now() / 1000
      const primaryIntrinsics = markers[0]?.smoother.getActiveIntrinsics()
      const focalPx = primaryIntrinsics?.fy ?? FOCAL_FACTOR * Math.max(width, height)
      const fov = (2 * Math.atan(height / (2 * focalPx)) * 180) / Math.PI
      if (width !== lastWidth || height !== lastHeight || Math.abs(fov - lastFov) > 0.05) {
        lastWidth = width
        lastHeight = height
        lastFov = fov
        renderer.setPixelRatio(window.devicePixelRatio || 1)
        renderer.setSize(width, height, false)
        camera.fov = fov
        camera.aspect = width / height
        camera.updateProjectionMatrix()
      }

      if (activeRef.current) {
        try {
          const seen = new Set<string>()
          for (const marker of markers) {
            const pose = marker.smoother.getPose()
            let entry = entries.get(marker.target.id)
            if (!entry) {
              entry = buildMarkerContent(marker.target)
              entries.set(marker.target.id, entry)
              scene.add(entry.group)
            }
            seen.add(marker.target.id)
            if (pose) {
              applyPose(entry, pose, timeS)
            } else {
              entry.group.visible = false
            }
          }
          for (const [id, entry] of entries) {
            if (!seen.has(id)) {
              entry.group.visible = false
            }
          }
          const targetExposure = getExposureRef.current?.() ?? 1.0
          renderer.toneMappingExposure += (targetExposure - renderer.toneMappingExposure) * 0.05
          renderer.render(scene, camera)
        } catch (error) {
          console.error('MarkerCubeRenderer (web): render failed, stopping loop', error)
          cancelAnimationFrame(frameId)
        }
      }
    }

    frameId = requestAnimationFrame(render)

    return () => {
      canvas.removeEventListener('click', onCanvasClick)
      cancelAnimationFrame(frameId)
      for (const entry of entries.values()) {
        disposeEntry(entry)
      }
      entries.clear()
      envTexture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.removeChild(canvas)
    }
  }, [getMarkers])

  return (
    <View
      ref={(node) => {
        hostRef.current = node as unknown as HTMLElement | null
      }}
      style={{ flex: 1 }}
    />
  )
}
