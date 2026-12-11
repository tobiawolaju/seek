import {
  ViroAmbientLight,
  ViroARPlane,
  ViroARScene,
  ViroMaterials,
  ViroQuad,
  ViroSphere,
  ViroText,
} from '@reactvision/react-viro'

ViroMaterials.createMaterials({
  seekFloorDot: {
    diffuseColor: '#14F195',
    lightingModel: 'Constant',
  },
  seekFloorPad: {
    blendMode: 'Alpha',
    diffuseColor: '#9945FF',
    lightingModel: 'Constant',
    alpha: 0.5,
    writesToDepthBuffer: false,
  },
})

function FloorMarker() {
  return (
    <ViroARPlane alignment="Horizontal" minHeight={0.2} minWidth={0.2}>
      <ViroQuad height={0.6} materials={['seekFloorPad']} position={[0, 0.01, 0]} rotation={[-90, 0, 0]} width={0.6} />
      <ViroSphere materials={['seekFloorDot']} position={[0, 0.06, 0]} radius={0.04} />
      <ViroText
        color="#14F195"
        position={[0, 0.2, 0]}
        style={{ fontFamily: 'Arial', fontSize: 18, height: 0.2, textAlign: 'center', width: 1.4 }}
        text="FLOOR DETECTED"
        transformBehaviors="billboard"
      />
    </ViroARPlane>
  )
}

export function ArFloorScene() {
  return (
    <ViroARScene anchorDetectionTypes={['planesHorizontal']}>
      <ViroAmbientLight color="#ffffff" intensity={1000} />
      <FloorMarker />
    </ViroARScene>
  )
}
