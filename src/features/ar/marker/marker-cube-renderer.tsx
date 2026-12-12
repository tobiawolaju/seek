import { GLView } from 'expo-gl'
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import * as THREE from 'three'

import { FOCAL_FACTOR, MARKER_CUBE_SIZE, type MarkerPoseSmoother } from '@/features/ar/marker/marker-pose'

// BoxGeometry material order: [+x, -x, +y, -y, +z, -z]
const FACE_COLORS = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#8e24aa', '#fb8c00']

/**
 * Renders the tracked 3D cube with Three.js on an `expo-gl` surface placed
 * directly over the camera preview. Each animation frame it reads the latest
 * smoothed pose (which expires after the tracking-loss grace period, hiding
 * the cube) and draws the cube at that pose. The projection FOV is derived
 * from the same focal-length estimate used by pose estimation so the cube
 * stays registered with the marker.
 */
export function MarkerCubeRenderer({ active = true, smoother }: { active?: boolean; smoother: MarkerPoseSmoother }) {
  const sizeRef = useRef({ height: 0, width: 0 })
  const cleanupRef = useRef<(() => void) | null>(null)
  const activeRef = useRef(active)

  useEffect(() => {
    activeRef.current = active
  }, [active])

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

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 100)

    scene.add(new THREE.AmbientLight(0xffffff, 1.8))
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4)
    keyLight.position.set(3, 4, 5)
    scene.add(keyLight)

    const geometry = new THREE.BoxGeometry(MARKER_CUBE_SIZE, MARKER_CUBE_SIZE, MARKER_CUBE_SIZE)
    const materials = FACE_COLORS.map((color) => new THREE.MeshLambertMaterial({ color }))
    const cube = new THREE.Mesh(geometry, materials)
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0xffffff }),
    )
    cube.add(edges)
    cube.visible = false
    scene.add(cube)

    let frameId = 0
    let lastBufferWidth = 0
    let lastBufferHeight = 0
    let lastViewWidth = 0
    let lastViewHeight = 0

    const render = () => {
      frameId = requestAnimationFrame(render)

      const { height, width } = sizeRef.current
      if (width <= 0 || height <= 0) {
        return
      }

      // Size the renderer from expo-gl's actual drawing buffer (the TextureView
      // surface in device pixels), not from assumed layout-dp x PixelRatio.
      // A mismatched viewport shifts/scales the whole projection, which made
      // the cube appear displaced from the marker.
      const bufferWidth = gl.drawingBufferWidth
      const bufferHeight = gl.drawingBufferHeight
      if (
        bufferWidth > 0 &&
        bufferHeight > 0 &&
        (bufferWidth !== lastBufferWidth ||
          bufferHeight !== lastBufferHeight ||
          width !== lastViewWidth ||
          height !== lastViewHeight)
      ) {
        lastBufferWidth = bufferWidth
        lastBufferHeight = bufferHeight
        lastViewWidth = width
        lastViewHeight = height
        renderer.setPixelRatio(1)
        renderer.setSize(bufferWidth, bufferHeight, false)
        const focalPx = FOCAL_FACTOR * Math.max(width, height)
        camera.fov = (2 * Math.atan(height / (2 * focalPx)) * 180) / Math.PI
        camera.aspect = bufferWidth / bufferHeight
        camera.updateProjectionMatrix()
      }

      if (activeRef.current) {
        try {
          const pose = smoother.getPose()
          if (pose) {
            cube.visible = true
            cube.position.set(pose.position[0], pose.position[1], pose.position[2])
            cube.quaternion.set(pose.quaternion[0], pose.quaternion[1], pose.quaternion[2], pose.quaternion[3])
          } else {
            cube.visible = false
          }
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
      edges.geometry.dispose()
      geometry.dispose()
      materials.forEach((material) => material.dispose())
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
