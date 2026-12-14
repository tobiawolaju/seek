import * as THREE from 'three'

import { MARKER_CUBE_LIFT, MARKER_CUBE_SIZE, type MarkerPose } from '@/features/ar/marker/marker-pose'
import type { MarkerTarget } from '@/features/ar/marker/marker-target'

/**
 * Builds a small studio environment (dark room + bright overhead key panel,
 * cool fill, warm bounce, soft frontal panel) and renders it through PMREM
 * for image-based lighting. Custom-built instead of RoomEnvironment to avoid
 * addon-path surprises under Metro/expo-gl; gives MeshStandardMaterial
 * believable reflections/ambient so content sits in the scene instead of
 * looking flat-lit. Dispose the returned texture with the renderer.
 */
export function createSceneEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene()

  const panel = (width: number, height: number, r: number, g: number, b: number) => {
    const material = new THREE.MeshBasicMaterial()
    material.color.setRGB(r, g, b)
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  }

  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ side: THREE.BackSide }))
  ;(room.material as THREE.MeshBasicMaterial).color.setRGB(0.16, 0.18, 0.22)
  envScene.add(room)

  const key = panel(9, 5, 6, 6, 6)
  key.position.set(0, 7, -2)
  key.lookAt(0, 0, 0)
  envScene.add(key)

  const fill = panel(6, 6, 1.1, 1.5, 2.1)
  fill.position.set(-8, 1, 3)
  fill.lookAt(0, 0, 0)
  envScene.add(fill)

  const bounce = panel(7, 4, 1.7, 1.15, 0.7)
  bounce.position.set(4, -7, 2)
  bounce.lookAt(0, 0, 0)
  envScene.add(bounce)

  const frontal = panel(10, 6, 0.85, 0.87, 0.9)
  frontal.position.set(0, 1.5, 9)
  frontal.lookAt(0, 0, 0)
  envScene.add(frontal)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTexture = pmrem.fromScene(envScene, 0.04).texture
  pmrem.dispose()
  envScene.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    const material = mesh.material as THREE.Material | undefined
    material?.dispose()
  })
  return envTexture
}

export interface MarkerSceneEntry {
  animated: THREE.Object3D | null
  group: THREE.Group
  materials: { baseOpacity: number; material: THREE.Material }[]
  target: MarkerTarget
}

/** Builds the anchored content for one marker target: a thin white crosshair
 * on the marker plane grounding everything, plus the content mesh
 * (cube / token / beacon). */
export function buildMarkerContent(target: MarkerTarget): MarkerSceneEntry {
  const group = new THREE.Group()
  const materials: MarkerSceneEntry['materials'] = []
  const track = <T extends THREE.Material>(material: T, baseOpacity = 1): T => {
    material.transparent = true
    materials.push({ baseOpacity, material })
    return material
  }

  // Thin white crosshair on the marker plane itself. The group origin is
  // the content centre lifted off the plane, so the plane is at local
  // z = +MARKER_CUBE_LIFT (behind the content, away from the viewer).
  const crosshairMaterial = () =>
    track(new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, side: THREE.DoubleSide }), 0.75)
  const CROSSHAIR_LENGTH = 1.3
  const CROSSHAIR_THICKNESS = 0.016
  const horizontal = new THREE.Mesh(new THREE.PlaneGeometry(CROSSHAIR_LENGTH, CROSSHAIR_THICKNESS), crosshairMaterial())
  horizontal.position.set(0, 0, MARKER_CUBE_LIFT)
  group.add(horizontal)
  const vertical = new THREE.Mesh(new THREE.PlaneGeometry(CROSSHAIR_THICKNESS, CROSSHAIR_LENGTH), crosshairMaterial())
  vertical.position.set(0, 0, MARKER_CUBE_LIFT)
  group.add(vertical)
  const centerDot = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), crosshairMaterial())
  centerDot.position.set(0, 0, MARKER_CUBE_LIFT)
  group.add(centerDot)

  // Soft blob contact shadow on the marker plane (two stacked discs read as
  // a soft shadow in perspective; far cheaper than a shadow map on low-end
  // devices, and fades with the rest of the content while coasting).
  const blobOuter = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 32),
    track(new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: false, side: THREE.DoubleSide }), 0.1),
  )
  blobOuter.position.set(0, 0, MARKER_CUBE_LIFT - 0.004)
  blobOuter.renderOrder = 1
  group.add(blobOuter)
  const blobInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 32),
    track(new THREE.MeshBasicMaterial({ color: 0x000000, depthWrite: false, side: THREE.DoubleSide }), 0.18),
  )
  blobInner.position.set(0, 0, MARKER_CUBE_LIFT - 0.006)
  blobInner.renderOrder = 2
  group.add(blobInner)

  let animated: THREE.Object3D | null = null

  // PBR (MeshStandardMaterial) everywhere below: responds to the scene
  // environment + directional light with diffuse/specular/roughness instead
  // of Lambert's flat diffuse. Single accent (green) material per content.
  if (target.contentType === 'token') {
    const coin = new THREE.Group()
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.07, 40),
      track(
        new THREE.MeshStandardMaterial({
          color: target.accentColor,
          envMapIntensity: 1.1,
          metalness: 0.65,
          roughness: 0.28,
        }),
      ),
    )
    face.rotation.x = Math.PI / 2
    coin.add(face)
    const edge = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.022, 10, 40),
      track(
        new THREE.MeshStandardMaterial({ color: '#f5f5f5', envMapIntensity: 1.2, metalness: 0.9, roughness: 0.22 }),
      ),
    )
    coin.add(edge)
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.09, 0.02),
      track(
        new THREE.MeshStandardMaterial({ color: '#111111', envMapIntensity: 0.7, metalness: 0.3, roughness: 0.55 }),
      ),
    )
    bar.position.set(0, 0, -0.045)
    coin.add(bar)
    group.add(coin)
    animated = coin
  } else if (target.contentType === 'beacon') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.36, 4),
      track(
        new THREE.MeshStandardMaterial({
          color: target.accentColor,
          envMapIntensity: 1.0,
          flatShading: true,
          metalness: 0.25,
          roughness: 0.32,
        }),
      ),
    )
    cone.rotation.x = -Math.PI / 2
    group.add(cone)
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 12),
      track(new THREE.MeshBasicMaterial({ color: '#ffffff' })),
    )
    tip.position.set(0, 0, -0.26)
    group.add(tip)
    animated = tip
  } else {
    // Single green PBR cube. BoxGeometry already has flat per-face normals,
    // so flatShading would be a no-op here; unlit edge lines are dropped —
    // they'd look pasted-on next to shaded PBR.
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(MARKER_CUBE_SIZE, MARKER_CUBE_SIZE, MARKER_CUBE_SIZE),
      track(
        new THREE.MeshStandardMaterial({
          color: target.accentColor,
          envMapIntensity: 0.9,
          metalness: 0.15,
          roughness: 0.38,
        }),
      ),
    )
    group.add(mesh)
  }

  group.visible = false
  return { animated, group, materials, target }
}

export function disposeEntry(entry: MarkerSceneEntry) {
  entry.group.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
  })
  for (const { material } of entry.materials) {
    material.dispose()
  }
}

export function applyPose(entry: MarkerSceneEntry, pose: MarkerPose, timeS: number) {
  entry.group.visible = true
  entry.group.position.set(pose.position[0], pose.position[1], pose.position[2])
  entry.group.quaternion.set(pose.quaternion[0], pose.quaternion[1], pose.quaternion[2], pose.quaternion[3])
  const opacity = pose.opacity ?? 1
  for (const { baseOpacity, material } of entry.materials) {
    material.opacity = baseOpacity * opacity
  }
  if (entry.animated && entry.target.contentType === 'token') {
    entry.animated.rotation.y = timeS * 1.4
  } else if (entry.animated && entry.target.contentType === 'beacon') {
    const pulse = 1 + 0.25 * Math.sin(timeS * 4)
    entry.animated.scale.set(pulse, pulse, pulse)
  }
}
