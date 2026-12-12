import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import * as THREE from 'three'

import { FOCAL_FACTOR, MARKER_CUBE_SIZE, type MarkerPoseSmoother } from '@/features/ar/marker/marker-pose'

// BoxGeometry material order: [+x, -x, +y, -y, +z, -z]
const FACE_COLORS = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#8e24aa', '#fb8c00']

/**
 * Browser counterpart of the expo-gl cube renderer, for iterating on pose and
 * rendering in the web preview without rebuilding the APK. Uses a plain
 * WebGL canvas with the same scene, focal estimate and pose source.
 */
export function MarkerCubeRenderer({ active = true, smoother }: { active?: boolean; smoother: MarkerPoseSmoother }) {
  const hostRef = useRef<HTMLElement | null>(null)
  const activeRef = useRef(active)

  useEffect(() => {
    activeRef.current = active
  }, [active])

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
    let lastWidth = 0
    let lastHeight = 0

    const render = () => {
      frameId = requestAnimationFrame(render)

      const width = host.clientWidth
      const height = host.clientHeight
      if (width > 0 && height > 0 && (width !== lastWidth || height !== lastHeight)) {
        lastWidth = width
        lastHeight = height
        renderer.setPixelRatio(window.devicePixelRatio || 1)
        renderer.setSize(width, height, false)
        const focalPx = FOCAL_FACTOR * Math.max(width, height)
        camera.fov = (2 * Math.atan(height / (2 * focalPx)) * 180) / Math.PI
        camera.aspect = width / height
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
        } catch (error) {
          console.error('MarkerCubeRenderer (web): render failed, stopping loop', error)
          cancelAnimationFrame(frameId)
        }
      }
    }

    frameId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(frameId)
      edges.geometry.dispose()
      geometry.dispose()
      materials.forEach((material) => material.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
      host.removeChild(canvas)
    }
  }, [smoother])

  return (
    <View
      pointerEvents="none"
      ref={(node) => {
        hostRef.current = node as unknown as HTMLElement | null
      }}
      style={{ flex: 1 }}
    />
  )
}
