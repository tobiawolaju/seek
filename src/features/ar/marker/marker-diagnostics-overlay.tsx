import { useEffect, useState } from 'react'
import { Switch, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { DeviceMotionTracker } from '@/features/ar/marker/device-motion'
import type { MarkerPoseSmoother } from '@/features/ar/marker/marker-pose'
import type { MarkerSurfaceClassifier } from '@/features/ar/marker/marker-surface'

interface DiagnosticsSnapshot {
  alpha: number
  alphaPosition: number
  confidence: number
  filteredText: string
  focalFactor: number
  gravity: [number, number, number]
  intrinsicsLocked: boolean
  magnitude: number
  mode: string
  motionState: string
  opacity: number
  normalText: string
  positionText: string
  predictedText: string
  processingMs: number | null
  quaternionText: string
  rawText: string
  reprojectionErrorPx: number | null
  sensorsText: string
  surfaceConfidence: number
  surfaceType: string
  trackingAgeMs: number | null
  variance: number
  velocityText: string
}

function formatVec(vector: readonly [number, number, number]) {
  return vector.map((value) => value.toFixed(2)).join(', ')
}

function formatNumber(value: number, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : '—'
}

/**
 * Development diagnostics overlay for the camera preview. Shows sensor
 * availability, motion state, gravity, surface classification and smoothing
 * diagnostics, with a switch to enable/disable sensor-assisted smoothing
 * for A/B comparison against the baseline tracker.
 */
export function MarkerDiagnosticsOverlay({
  assistEnabled,
  classifier,
  onAssistChange,
  smoother,
  tracker,
}: {
  assistEnabled: boolean
  classifier: MarkerSurfaceClassifier
  onAssistChange: (enabled: boolean) => void
  smoother: MarkerPoseSmoother
  tracker: DeviceMotionTracker
}) {
  const insets = useSafeAreaInsets()
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot | null>(null)

  useEffect(() => {
    let mounted = true

    const refresh = () => {
      const motion = tracker.getSnapshot()
      const diagnostics = smoother.getDiagnostics()
      // Android device frame (x right, y up, z out of screen) -> CV camera
      // frame (x right, y down, z forward): flip y and z.
      const gravityCamera: [number, number, number] = [motion.gravity[0], -motion.gravity[1], -motion.gravity[2]]
      const surface = classifier.update(diagnostics.normalCamera, motion.available ? gravityCamera : null)
      const pose = smoother.getPose()

      if (!mounted) {
        return
      }
      setSnapshot({
        alpha: diagnostics.alpha,
        alphaPosition: diagnostics.alphaPosition,
        confidence: diagnostics.confidence,
        filteredText: diagnostics.filteredPosition ? formatVec(diagnostics.filteredPosition) : '—',
        focalFactor: diagnostics.focalFactor,
        gravity: motion.gravity,
        intrinsicsLocked: diagnostics.intrinsicsLocked,
        magnitude: motion.magnitude,
        mode: diagnostics.mode,
        motionState: motion.state,
        opacity: diagnostics.opacity,
        normalText: diagnostics.normalCamera ? formatVec(diagnostics.normalCamera) : '—',
        positionText: pose ? formatVec(pose.position) : '—',
        predictedText: diagnostics.predictedPosition ? formatVec(diagnostics.predictedPosition) : '—',
        processingMs: diagnostics.frameProcessingMs,
        quaternionText: pose ? pose.quaternion.map((value) => value.toFixed(2)).join(', ') : '—',
        rawText: diagnostics.rawPosition ? formatVec(diagnostics.rawPosition) : '—',
        reprojectionErrorPx: diagnostics.reprojectionErrorPx,
        sensorsText: `accel ${motion.available ? 'yes' : 'no'} · gyro ${motion.gyroscopeAvailable ? 'yes' : 'no'} · mag ${motion.magnetometerAvailable ? 'yes' : 'no'}`,
        surfaceConfidence: surface.confidence,
        surfaceType: surface.type,
        trackingAgeMs: diagnostics.trackingAgeMs,
        variance: motion.variance,
        velocityText: formatVec(diagnostics.velocity),
      })
    }

    refresh()
    const interval = setInterval(refresh, 150)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [classifier, smoother, tracker])

  return (
    <View
      pointerEvents="box-none"
      style={{
        left: 12,
        maxWidth: 300,
        position: 'absolute',
        top: insets.top + 56,
      }}
    >
      <View className="gap-1 rounded-2xl bg-black/70 p-3">
        <Text className="text-xs font-bold text-white">Tracking diagnostics</Text>
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-white/80">Sensor assist</Text>
          <Switch onValueChange={onAssistChange} value={assistEnabled} />
        </View>
        {snapshot ? (
          <>
            <Text className="text-[11px] text-white/70">Sensors: {snapshot.sensorsText}</Text>
            <Text className="text-[11px] text-white/70">Motion: {snapshot.motionState}</Text>
            <Text className="text-[11px] text-white/70">
              Mode: {snapshot.mode} · Opacity: {snapshot.opacity.toFixed(2)} · Focal: {snapshot.focalFactor.toFixed(2)}
              {snapshot.intrinsicsLocked ? ' (calibrated)' : ' (adaptive)'}
            </Text>
            <Text className="text-[11px] text-white/70">
              Magnitude: {formatNumber(snapshot.magnitude)} · Variance: {formatNumber(snapshot.variance)}
            </Text>
            <Text className="text-[11px] text-white/70">Gravity: {formatVec(snapshot.gravity)}</Text>
            <Text className="text-[11px] text-white/70">
              Surface: {snapshot.surfaceType} ({snapshot.surfaceConfidence.toFixed(2)})
            </Text>
            <Text className="text-[11px] text-white/70">Normal: {snapshot.normalText}</Text>
            <Text className="text-[11px] text-white/70">
              Alpha pos/quat: {formatNumber(snapshot.alphaPosition)} / {formatNumber(snapshot.alpha)} · Reproj:{' '}
              {snapshot.reprojectionErrorPx != null ? `${formatNumber(snapshot.reprojectionErrorPx)}px` : '—'}
            </Text>
            <Text className="text-[11px] text-white/70">
              Confidence: {snapshot.confidence.toFixed(2)} · Age:{' '}
              {snapshot.trackingAgeMs != null ? `${Math.round(snapshot.trackingAgeMs)}ms` : '—'} · Proc:{' '}
              {snapshot.processingMs != null ? `${Math.round(snapshot.processingMs)}ms` : '—'}
            </Text>
            <Text className="text-[11px] text-white/70">Velocity: {snapshot.velocityText}</Text>
            <Text className="text-[11px] text-white/70">Raw: {snapshot.rawText}</Text>
            <Text className="text-[11px] text-white/70">Filtered: {snapshot.filteredText}</Text>
            <Text className="text-[11px] text-white/70">Predicted: {snapshot.predictedText}</Text>
            <Text className="text-[11px] text-white/70">Position: {snapshot.positionText}</Text>
            <Text className="text-[11px] text-white/70">Quaternion: {snapshot.quaternionText}</Text>
          </>
        ) : (
          <Text className="text-[11px] text-white/70">Collecting…</Text>
        )}
      </View>
    </View>
  )
}
