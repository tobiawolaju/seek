import * as THREE from 'three'

import { MARKER_CUBE_LIFT, MARKER_CUBE_SIZE, type MarkerPose } from '@/features/ar/marker/marker-pose'
import type { MarkerTarget } from '@/features/ar/marker/marker-target'

// BoxGeometry material order: [+x, -x, +y, -y, +z, -z]
const FACE_COLORS = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#8e24aa', '#fb8c00']

export interface MarkerSceneEntry {
  animated: THREE.Object3D | null
  group: THREE.Group
  materials: { baseOpacity: number; material: THREE.Material }[]
  target: MarkerTarget
}

/** Builds the anchored content for one marker target: the marker-plane disc
 * grounding everything, plus the content mesh (cube / token / beacon). */
export function buildMarkerContent(target: MarkerTarget): MarkerSceneEntry {
  const group = new THREE.Group()
  const materials: MarkerSceneEntry['materials'] = []
  const track = <T extends THREE.Material>(material: T, baseOpacity = 1): T => {
    material.transparent = true
    materials.push({ baseOpacity, material })
    return material
  }

  // Marker plane disc + rim, sitting on the marker itself. The group origin
  // is the content centre lifted off the plane, so the plane is at local
  // z = +MARKER_CUBE_LIFT (behind the content, away from the viewer).
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 40),
    track(new THREE.MeshBasicMaterial({ color: target.accentColor, depthWrite: false, side: THREE.DoubleSide }), 0.16),
  )
  disc.position.set(0, 0, MARKER_CUBE_LIFT)
  group.add(disc)
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(0.64, 0.68, 40),
    track(new THREE.MeshBasicMaterial({ color: target.accentColor, side: THREE.DoubleSide }), 0.85),
  )
  rim.position.set(0, 0, MARKER_CUBE_LIFT)
  group.add(rim)

  let animated: THREE.Object3D | null = null

  if (target.contentType === 'token') {
    const coin = new THREE.Group()
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.07, 40),
      track(new THREE.MeshLambertMaterial({ color: target.accentColor })),
    )
    face.rotation.x = Math.PI / 2
    coin.add(face)
    const edge = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.022, 10, 40),
      track(new THREE.MeshLambertMaterial({ color: '#ffffff' })),
    )
    coin.add(edge)
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.09, 0.02),
      track(new THREE.MeshLambertMaterial({ color: '#0b0b0b' })),
    )
    bar.position.set(0, 0, -0.045)
    coin.add(bar)
    group.add(coin)
    animated = coin
  } else if (target.contentType === 'beacon') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.36, 4),
      track(new THREE.MeshLambertMaterial({ color: target.accentColor })),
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
    const geometry = new THREE.BoxGeometry(MARKER_CUBE_SIZE, MARKER_CUBE_SIZE, MARKER_CUBE_SIZE)
    const mesh = new THREE.Mesh(
      geometry,
      FACE_COLORS.map((color) => track(new THREE.MeshLambertMaterial({ color }))),
    )
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      track(new THREE.LineBasicMaterial({ color: 0xffffff })),
    )
    mesh.add(edges)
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
