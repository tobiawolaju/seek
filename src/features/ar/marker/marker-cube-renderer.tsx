import { GLView } from 'expo-gl'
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
 * Renders tracked marker content with Three.js on an `expo-gl` surface placed
 * directly over the camera preview. Each animation frame it reads the latest
 * smoothed poses (which coast briefly and fade on detection loss) and draws
 * each marker's content at its pose. The projection FOV follows the same
 * intrinsics the pose estimation currently uses (real calibration when the
 * platform supplies it, otherwise the adaptive focal estimate) so content
 * stays registered with its marker.
 */
export function MarkerCubeRenderer({
  active = true,
  getExposure,
  getMarkers,
  onCardPress,
}: {
  active?: boolean
  /** Target tone-mapping exposure from scene brightness (session-driven). */
  getExposure?: () => number
  getMarkers: () => ActiveMarker[]
  /** Web-preview only: clicking the in-scene spot label. Ignored on native. */
  onCardPress?: () => void
}) {
  void onCardPress
  const sizeRef = useRef({ height: 0, width: 0 })
  const cleanupRef = useRef<(() => void) | null>(null)
  const activeRef = useRef(active)
  const getExposureRef = useRef(getExposure)

  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    getExposureRef.current = getExposure
  }, [getExposure])

  useEffect(() => {
    return () => {
      cleanupRef.current?.()
      cleanupRef.current = null
    }
  }, [])

  function handleContextCreate(gl: Parameters<NonNullable<React.ComponentProps<typeof GLView>['onContextCreate']>>[0]) {
    cleanupRef.current?.()

    // Three.js defaults `canvas = createCanvasElement()` (which uses
    // `document`, unavailable in React Native) whenever no canvas is passed —
    // even when a context is provided. Pass a minimal canvas shim explicitly
    // so that default never runs; all drawing goes to the expo-gl context.
    const canvas = {
      addEventListener: () => undefined,
      height: 1,
      removeEventListener: () => undefined,
      style: {} as Record<string, string>,
      width: 1,
    } as unknown as HTMLCanvasElement

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        canvas,
        context: gl as unknown as WebGLRenderingContext,
      })
    } catch (error) {
      console.error('MarkerCubeRenderer: failed to create Three.js renderer', error)
      cleanupRef.current = () => undefined
      return
    }
    renderer.setClearColor(0x000000, 0)
    // Filmic tone mapping keeps PBR highlights from clipping against the
    // camera preview; exposure is nudged per-frame from scene brightness.
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.0
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const scene = new THREE.Scene()
    // Image-based lighting for MeshStandardMaterial content.
    const envTexture = createSceneEnvironment(renderer)
    scene.environment = envTexture
    const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 100)

    // Environment provides most ambient light now; keep these modest.
    scene.add(new THREE.AmbientLight(0xffffff, 0.35))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6)
    keyLight.position.set(3, 4, 5)
    scene.add(keyLight)

    const entries = new Map<string, MarkerSceneEntry>()
    let frameId = 0
    let lastBufferWidth = 0
    let lastBufferHeight = 0
    let lastViewWidth = 0
    let lastViewHeight = 0
    let lastFov = 0

    const render = () => {
      frameId = requestAnimationFrame(render)

      const { height, width } = sizeRef.current
      if (width <= 0 || height <= 0) {
        return
      }

      const markers = getMarkers()
      const timeS = Date.now() / 1000

      // Size the renderer from expo-gl's actual drawing buffer (the TextureView
      // surface in device pixels), not from assumed layout-dp x PixelRatio.
      // A mismatched viewport shifts/scales the whole projection, which made
      // the cube appear displaced from the marker.
      const bufferWidth = gl.drawingBufferWidth
      const bufferHeight = gl.drawingBufferHeight
      const primaryIntrinsics = markers[0]?.smoother.getActiveIntrinsics()
      const focalPx = primaryIntrinsics?.fy ?? FOCAL_FACTOR * Math.max(width, height)
      const fov = (2 * Math.atan(height / (2 * focalPx)) * 180) / Math.PI
      if (
        bufferWidth > 0 &&
        bufferHeight > 0 &&
        (bufferWidth !== lastBufferWidth ||
          bufferHeight !== lastBufferHeight ||
          width !== lastViewWidth ||
          height !== lastViewHeight ||
          Math.abs(fov - lastFov) > 0.05)
      ) {
        lastBufferWidth = bufferWidth
        lastBufferHeight = bufferHeight
        lastViewWidth = width
        lastViewHeight = height
        lastFov = fov
        renderer.setPixelRatio(1)
        renderer.setSize(bufferWidth, bufferHeight, false)
        camera.fov = fov
        camera.aspect = bufferWidth / bufferHeight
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
          // expo-gl batches GL commands; without ending the frame the batch
          // is never flushed/swapped to the surface and nothing is presented.
          gl.endFrameEXP()
        } catch (error) {
          console.error('MarkerCubeRenderer: render failed, stopping loop', error)
          cancelAnimationFrame(frameId)
        }
      }
    }

    frameId = requestAnimationFrame(render)

    cleanupRef.current = () => {
      cancelAnimationFrame(frameId)
      for (const entry of entries.values()) {
        disposeEntry(entry)
      }
      entries.clear()
      envTexture.dispose()
      renderer.dispose()
    }
  }

  return (
    <View
      onLayout={(event) => {
        sizeRef.current = {
          height: event.nativeEvent.layout.height,
          width: event.nativeEvent.layout.width,
        }
      }}
      pointerEvents="none"
      style={{ flex: 1 }}
    >
      <GLView onContextCreate={handleContextCreate} style={{ flex: 1 }} />
    </View>
  )
}
