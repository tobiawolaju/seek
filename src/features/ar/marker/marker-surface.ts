import type { MarkerVec3 } from '@/features/ar/marker/marker-pose'

export type SurfaceType = 'horizontal' | 'inclined' | 'vertical'

export interface SurfaceClassification {
  /** Angle between marker normal axis and gravity axis, degrees (0..90, axes are undirected). */
  angleDeg: number | null
  confidence: number
  gravity: MarkerVec3 | null
  normal: MarkerVec3 | null
  type: SurfaceType
}

const HORIZONTAL_MAX_DEG = 20
const VERTICAL_MIN_DEG = 70
const NORMAL_SMOOTHING = 0.35
const CLASSIFY_HOLD_MS = 250

function normalize(vector: MarkerVec3): MarkerVec3 | null {
  const length = Math.hypot(vector[0], vector[1], vector[2])
  if (!Number.isFinite(length) || length < 1e-9) {
    return null
  }
  return [vector[0] / length, vector[1] / length, vector[2] / length]
}

export function classifySurfaceAngle(angleDeg: number): SurfaceType {
  if (angleDeg <= HORIZONTAL_MAX_DEG) {
    return 'horizontal'
  }
  if (angleDeg >= VERTICAL_MIN_DEG) {
    return 'vertical'
  }
  return 'inclined'
}

/**
 * Classifies the marker's supporting surface from its plane normal versus
 * gravity. Both vectors must be in the same frame (CV camera coords: x right,
 * y down, z forward). Gravity is only a reference — pose is never forced to
 * align with it. The normal axis is undirected (a plane has two sides), so
 * the angle is folded into 0..90 degrees.
 */
export class MarkerSurfaceClassifier {
  private candidate: SurfaceType | null = null
  private candidateSince = 0
  private currentType: SurfaceType = 'inclined'
  private lastAngleDeg: number | null = null
  private lastConfidence = 0
  private lastGravity: MarkerVec3 | null = null
  private smoothedNormal: MarkerVec3 | null = null

  update(
    normalCamera: MarkerVec3 | null,
    gravityCamera: MarkerVec3 | null,
    now: number = Date.now(),
  ): SurfaceClassification {
    const normal = normalCamera ? normalize(normalCamera) : null
    const gravity = gravityCamera ? normalize(gravityCamera) : null

    if (!normal || !gravity) {
      return this.getClassification()
    }

    this.lastGravity = gravity

    // Temporally smooth the (undirected) normal before classifying.
    if (!this.smoothedNormal) {
      this.smoothedNormal = normal
    } else {
      let target = normal
      const dotWithSmoothed =
        target[0] * this.smoothedNormal[0] + target[1] * this.smoothedNormal[1] + target[2] * this.smoothedNormal[2]
      if (dotWithSmoothed < 0) {
        target = [-target[0], -target[1], -target[2]]
      }
      const blended: MarkerVec3 = [
        this.smoothedNormal[0] + NORMAL_SMOOTHING * (target[0] - this.smoothedNormal[0]),
        this.smoothedNormal[1] + NORMAL_SMOOTHING * (target[1] - this.smoothedNormal[1]),
        this.smoothedNormal[2] + NORMAL_SMOOTHING * (target[2] - this.smoothedNormal[2]),
      ]
      this.smoothedNormal = normalize(blended) ?? this.smoothedNormal
    }

    const dot = Math.min(
      1,
      Math.abs(
        this.smoothedNormal[0] * gravity[0] + this.smoothedNormal[1] * gravity[1] + this.smoothedNormal[2] * gravity[2],
      ),
    )
    const angleDeg = (Math.acos(dot) * 180) / Math.PI
    this.lastAngleDeg = angleDeg

    // Confidence grows with distance from the nearest class boundary.
    const boundaryDistance = Math.min(Math.abs(angleDeg - HORIZONTAL_MAX_DEG), Math.abs(angleDeg - VERTICAL_MIN_DEG))
    this.lastConfidence = Math.min(0.95, Math.max(0.3, 0.55 + 0.45 * Math.min(1, boundaryDistance / 15)))

    const rawType = classifySurfaceAngle(angleDeg)
    if (rawType === this.currentType) {
      this.candidate = null
    } else if (this.candidate !== rawType) {
      this.candidate = rawType
      this.candidateSince = now
    } else if (now - this.candidateSince >= CLASSIFY_HOLD_MS) {
      this.currentType = rawType
      this.candidate = null
    }

    return this.getClassification()
  }

  getClassification(): SurfaceClassification {
    return {
      angleDeg: this.lastAngleDeg,
      confidence: this.lastConfidence,
      gravity: this.lastGravity ? [...this.lastGravity] : null,
      normal: this.smoothedNormal ? [...this.smoothedNormal] : null,
      type: this.currentType,
    }
  }

  reset() {
    this.candidate = null
    this.candidateSince = 0
    this.currentType = 'inclined'
    this.lastAngleDeg = null
    this.lastConfidence = 0
    this.lastGravity = null
    this.smoothedNormal = null
  }
}
