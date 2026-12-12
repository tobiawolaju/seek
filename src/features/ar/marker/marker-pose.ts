// Marker pose estimation: QR corners (view pixels) -> tracked 3D cube pose.
//
// Pipeline: order the four detected corners (TL/TR/BR/BL in image space),
// compute the homography from the marker plane (unit square, width = 1) to the
// image points, then decompose the homography with an approximate pinhole
// camera model (K) into rotation + translation. Temporal smoothing in
// MarkerPoseSmoother reduces jitter; the pose expires after a short grace
// period so the cube disappears instead of floating at a stale position.

export interface MarkerPoint {
  x: number
  y: number
}

export type MarkerVec3 = [number, number, number]
export type MarkerQuat = [number, number, number, number]

export interface MarkerPose {
  /** Cube centre in Three.js camera space (x right, y up, z towards viewer). */
  position: MarkerVec3
  /** Cube orientation as an [x, y, z, w] quaternion in the same space. */
  quaternion: MarkerQuat
  /** Marker plane normal in CV camera coords (x right, y down, z forward). */
  normalCamera?: MarkerVec3
  /** RMS pixel error between homography-projected and detected corners. */
  reprojectionErrorPx?: number
  /** Reprojection error relative to mean marker edge length (dimensionless). */
  reprojectionErrorRatio?: number
}

/** Optional motion/confidence evidence for adaptive smoothing. */
export interface PoseUpdateEvidence {
  /** Suggested smoothing blend for this update (clamped internally). */
  alpha?: number
  motionState?: 'moving' | 'shaking' | 'stationary'
}

export interface SmootherDiagnostics {
  alpha: number
  confidence: number
  normalCamera: MarkerVec3 | null
  reprojectionErrorPx: number | null
  trackingAgeMs: number | null
}

interface OrderedMarkerCorners {
  topLeft: MarkerPoint
  topRight: MarkerPoint
  bottomRight: MarkerPoint
  bottomLeft: MarkerPoint
}

/**
 * Approximate focal length as a fraction of the larger view dimension.
 * A typical phone main camera has a vertical FOV of roughly 65-75 degrees in
 * portrait preview, which gives f ~= 0.72 * max(viewWidth, viewHeight).
 * This is an estimate (VisionCamera does not expose per-frame calibration on
 * Android here); it is good enough for stable marker attachment, with some
 * perspective error at extreme tilt angles.
 */
export const FOCAL_FACTOR = 0.72

/** Cube edge length relative to the marker width (marker width = 1). */
export const MARKER_CUBE_SIZE = 0.34

/** Distance the cube centre is lifted from the marker plane, towards the viewer. */
export const MARKER_CUBE_LIFT = 0.2

const MIN_MARKER_EDGE_PX = 24
const DEFAULT_GRACE_MS = 350

type Vec3 = [number, number, number]
type Quat = [number, number, number, number]

function distance(a: MarkerPoint, b: MarkerPoint) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function normalize(v: Vec3): Vec3 | null {
  const length = Math.hypot(v[0], v[1], v[2])
  if (!Number.isFinite(length) || length < 1e-12) {
    return null
  }

  return [v[0] / length, v[1] / length, v[2] / length]
}

export function orderMarkerCorners(points: readonly MarkerPoint[]): OrderedMarkerCorners | null {
  if (points.length < 4) {
    return null
  }

  const candidates = points.slice(0, 4)
  let topLeft = candidates[0]
  let bottomRight = candidates[0]
  let topRight = candidates[0]
  let bottomLeft = candidates[0]
  let minSum = Number.POSITIVE_INFINITY
  let maxSum = Number.NEGATIVE_INFINITY
  let maxDiff = Number.NEGATIVE_INFINITY
  let minDiff = Number.POSITIVE_INFINITY

  for (const point of candidates) {
    const sum = point.x + point.y
    const diff = point.x - point.y
    if (sum < minSum) {
      minSum = sum
      topLeft = point
    }
    if (sum > maxSum) {
      maxSum = sum
      bottomRight = point
    }
    if (diff > maxDiff) {
      maxDiff = diff
      topRight = point
    }
    if (diff < minDiff) {
      minDiff = diff
      bottomLeft = point
    }
  }

  return { bottomLeft, bottomRight, topLeft, topRight }
}

function solveLinearSystem(matrix: number[][], vector: number[]): number[] | null {
  const size = vector.length
  const rows = matrix.map((row, index) => [...row, vector[index]])

  for (let column = 0; column < size; column++) {
    let pivotRow = column
    for (let row = column + 1; row < size; row++) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivotRow][column])) {
        pivotRow = row
      }
    }
    if (Math.abs(rows[pivotRow][column]) < 1e-12) {
      return null
    }
    if (pivotRow !== column) {
      const swap = rows[column]
      rows[column] = rows[pivotRow]
      rows[pivotRow] = swap
    }

    const divisor = rows[column][column]
    for (let index = column; index <= size; index++) {
      rows[column][index] /= divisor
    }
    for (let row = 0; row < size; row++) {
      if (row === column) {
        continue
      }
      const factor = rows[row][column]
      if (factor === 0) {
        continue
      }
      for (let index = column; index <= size; index++) {
        rows[row][index] -= factor * rows[column][index]
      }
    }
  }

  return rows.map((row) => row[size])
}

/** Homography (row-major 3x3, h[8] = 1) from the marker plane to the image points. */
function computeHomography(ordered: OrderedMarkerCorners): number[] | null {
  const plane: MarkerPoint[] = [
    { x: -0.5, y: -0.5 },
    { x: 0.5, y: -0.5 },
    { x: 0.5, y: 0.5 },
    { x: -0.5, y: 0.5 },
  ]
  const image = [ordered.topLeft, ordered.topRight, ordered.bottomRight, ordered.bottomLeft]
  const matrix: number[][] = []
  const vector: number[] = []

  for (let index = 0; index < plane.length; index++) {
    const { x: px, y: py } = plane[index]
    const { x, y } = image[index]
    matrix.push([px, py, 1, 0, 0, 0, -x * px, -x * py])
    vector.push(x)
    matrix.push([0, 0, 0, px, py, 1, -y * px, -y * py])
    vector.push(y)
  }

  const solution = solveLinearSystem(matrix, vector)
  if (!solution) {
    return null
  }

  return [...solution, 1]
}

function rotationMatrixToQuaternion(m: number[]): Quat {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = m
  const trace = m00 + m11 + m22
  let x = 0
  let y = 0
  let z = 0
  let w = 1

  if (trace > 0) {
    const scale = Math.sqrt(trace + 1) * 2
    w = scale / 4
    x = (m21 - m12) / scale
    y = (m02 - m20) / scale
    z = (m10 - m01) / scale
  } else if (m00 > m11 && m00 > m22) {
    const scale = Math.sqrt(1 + m00 - m11 - m22) * 2
    x = scale / 4
    y = (m01 + m10) / scale
    z = (m02 + m20) / scale
    w = (m21 - m12) / scale
  } else if (m11 > m22) {
    const scale = Math.sqrt(1 + m11 - m00 - m22) * 2
    y = scale / 4
    x = (m01 + m10) / scale
    z = (m12 + m21) / scale
    w = (m02 - m20) / scale
  } else {
    const scale = Math.sqrt(1 + m22 - m00 - m11) * 2
    z = scale / 4
    x = (m02 + m20) / scale
    y = (m12 + m21) / scale
    w = (m10 - m01) / scale
  }

  const length = Math.hypot(x, y, z, w) || 1
  return [x / length, y / length, z / length, w / length]
}

function slerp(a: Quat, b: Quat, t: number): Quat {
  let [bx, by, bz, bw] = b
  let dotProduct = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw

  if (dotProduct < 0) {
    bx = -bx
    by = -by
    bz = -bz
    bw = -bw
    dotProduct = -dotProduct
  }

  if (dotProduct > 0.9995) {
    const x = a[0] + t * (bx - a[0])
    const y = a[1] + t * (by - a[1])
    const z = a[2] + t * (bz - a[2])
    const w = a[3] + t * (bw - a[3])
    const length = Math.hypot(x, y, z, w) || 1
    return [x / length, y / length, z / length, w / length]
  }

  const theta = Math.acos(Math.min(1, Math.max(-1, dotProduct)))
  const sinTheta = Math.sin(theta)
  const weightA = Math.sin((1 - t) * theta) / sinTheta
  const weightB = Math.sin(t * theta) / sinTheta

  return [
    weightA * a[0] + weightB * bx,
    weightA * a[1] + weightB * by,
    weightA * a[2] + weightB * bz,
    weightA * a[3] + weightB * bw,
  ]
}

function cornersToArray(ordered: OrderedMarkerCorners): MarkerPoint[] {
  return [ordered.topLeft, ordered.topRight, ordered.bottomRight, ordered.bottomLeft]
}

function arrayToCorners(points: MarkerPoint[]): OrderedMarkerCorners {
  return { bottomLeft: points[3], bottomRight: points[2], topLeft: points[0], topRight: points[1] }
}

/**
 * Chooses the cyclic rotation of `candidate` labels closest to `previous`.
 * Image-axis labelling (orderMarkerCorners) reassigns physical corners once
 * the marker rotates in-plane past ~45 degrees, which twists the pose.
 * Continuity alignment keeps each physical corner's label across frames as
 * the phone rolls/orbits, so the cube stays registered to the marker.
 */
export function alignCornersToPrevious(
  candidate: OrderedMarkerCorners,
  previous: OrderedMarkerCorners,
): OrderedMarkerCorners {
  const candidatePoints = cornersToArray(candidate)
  const previousPoints = cornersToArray(previous)
  let bestShift = 0
  let bestCost = Number.POSITIVE_INFINITY

  for (let shift = 0; shift < 4; shift++) {
    let cost = 0
    for (let index = 0; index < 4; index++) {
      const point = candidatePoints[(index + shift) % 4]
      const target = previousPoints[index]
      cost += (point.x - target.x) ** 2 + (point.y - target.y) ** 2
    }
    if (cost < bestCost) {
      bestCost = cost
      bestShift = shift
    }
  }

  if (bestShift === 0) {
    return candidate
  }
  const rotated = candidatePoints.map((_, index) => candidatePoints[(index + bestShift) % 4])
  return arrayToCorners(rotated)
}

/**
 * Estimates the cube pose from the four QR corners in preview-view pixels.
 * Returns null for degenerate/too-small detections.
 */
export function estimateCubePose(
  corners: readonly MarkerPoint[],
  viewWidth: number,
  viewHeight: number,
): MarkerPose | null {
  const ordered = orderMarkerCorners(corners)
  if (!ordered) {
    return null
  }
  return estimateCubePoseFromOrdered(ordered, viewWidth, viewHeight)
}

/** Pose from already-labelled corners (used by the continuity-aligned smoother). */
export function estimateCubePoseFromOrdered(
  ordered: OrderedMarkerCorners,
  viewWidth: number,
  viewHeight: number,
): MarkerPose | null {
  if (viewWidth <= 0 || viewHeight <= 0) {
    return null
  }

  const edges = [
    distance(ordered.topLeft, ordered.topRight),
    distance(ordered.topRight, ordered.bottomRight),
    distance(ordered.bottomRight, ordered.bottomLeft),
    distance(ordered.bottomLeft, ordered.topLeft),
  ]
  if (!edges.every((edge) => Number.isFinite(edge)) || Math.min(...edges) < MIN_MARKER_EDGE_PX) {
    return null
  }

  const homography = computeHomography(ordered)
  if (!homography) {
    return null
  }

  const planeCorners: MarkerPoint[] = [
    { x: -0.5, y: -0.5 },
    { x: 0.5, y: -0.5 },
    { x: 0.5, y: 0.5 },
    { x: -0.5, y: 0.5 },
  ]
  const imageCorners = [ordered.topLeft, ordered.topRight, ordered.bottomRight, ordered.bottomLeft]

  const focal = FOCAL_FACTOR * Math.max(viewWidth, viewHeight)
  const cx = viewWidth / 2
  const cy = viewHeight / 2

  // Hn = K^-1 * H, with K = [[f, 0, cx], [0, f, cy], [0, 0, 1]].
  const hn = [
    (homography[0] - cx * homography[6]) / focal,
    (homography[1] - cx * homography[7]) / focal,
    (homography[2] - cx * homography[8]) / focal,
    (homography[3] - cy * homography[6]) / focal,
    (homography[4] - cy * homography[7]) / focal,
    (homography[5] - cy * homography[8]) / focal,
    homography[6],
    homography[7],
    homography[8],
  ]
  const column1: Vec3 = [hn[0], hn[3], hn[6]]
  const column2: Vec3 = [hn[1], hn[4], hn[7]]
  const column3: Vec3 = [hn[2], hn[5], hn[8]]
  const norm1 = Math.hypot(...column1)
  const norm2 = Math.hypot(...column2)
  if (norm1 < 1e-12 || norm2 < 1e-12) {
    return null
  }

  let scale = 2 / (norm1 + norm2)
  let translation: Vec3 = [column3[0] * scale, column3[1] * scale, column3[2] * scale]
  // Camera coordinates here use +z into the scene, so depth must be positive.
  if (translation[2] < 0) {
    scale = -scale
    translation = [column3[0] * scale, column3[1] * scale, column3[2] * scale]
  }
  if (!Number.isFinite(translation[2]) || translation[2] < 0.05 || translation[2] > 100) {
    return null
  }

  const axisX = normalize([column1[0] * scale, column1[1] * scale, column1[2] * scale])
  const axisYRaw: Vec3 = [column2[0] * scale, column2[1] * scale, column2[2] * scale]
  if (!axisX) {
    return null
  }
  const projection = dot(axisYRaw, axisX)
  const axisY = normalize([
    axisYRaw[0] - projection * axisX[0],
    axisYRaw[1] - projection * axisX[1],
    axisYRaw[2] - projection * axisX[2],
  ])
  if (!axisY) {
    return null
  }
  const axisZ = cross(axisX, axisY)

  // Reprojection RMS of the *decomposed pose* (K·[R|t]), not of H: H fits any
  // four corners exactly, so H-based error would always be ~0. Pose-based
  // error grows when the quad is inconsistent with a rigid square under the
  // assumed intrinsics (bad detection, wrong focal, motion blur).
  let squaredErrorSum = 0
  for (let index = 0; index < planeCorners.length; index++) {
    const { x: px, y: py } = planeCorners[index]
    const camX = px * axisX[0] + py * axisY[0] + translation[0]
    const camY = px * axisX[1] + py * axisY[1] + translation[1]
    const camZ = px * axisX[2] + py * axisY[2] + translation[2]
    if (camZ < 1e-6) {
      return null
    }
    const projectedX = (focal * camX) / camZ + cx
    const projectedY = (focal * camY) / camZ + cy
    squaredErrorSum += (projectedX - imageCorners[index].x) ** 2 + (projectedY - imageCorners[index].y) ** 2
  }
  const reprojectionErrorPx = Math.sqrt(squaredErrorSum / planeCorners.length)
  const meanEdgePx = edges.reduce((sum, edge) => sum + edge, 0) / edges.length
  const reprojectionErrorRatio = meanEdgePx > 0 ? reprojectionErrorPx / meanEdgePx : 0

  // Cube centre: marker centre lifted towards the viewer (-marker Z, since
  // marker +Z points away from the viewer into the page in camera coords).
  const centerCamera: Vec3 = [
    translation[0] - MARKER_CUBE_LIFT * axisZ[0],
    translation[1] - MARKER_CUBE_LIFT * axisZ[1],
    translation[2] - MARKER_CUBE_LIFT * axisZ[2],
  ]

  // Convert camera coords (x right, y down, z forward) to Three.js camera
  // coords (x right, y up, z towards viewer) via S = diag(1, -1, -1).
  const columnsThree: Vec3[] = [axisX, axisY, axisZ].map((axis) => [axis[0], -axis[1], -axis[2]])
  const rotationRowMajor = [
    columnsThree[0][0],
    columnsThree[1][0],
    columnsThree[2][0],
    columnsThree[0][1],
    columnsThree[1][1],
    columnsThree[2][1],
    columnsThree[0][2],
    columnsThree[1][2],
    columnsThree[2][2],
  ]

  return {
    normalCamera: axisZ,
    position: [centerCamera[0], -centerCamera[1], -centerCamera[2]],
    quaternion: rotationMatrixToQuaternion(rotationRowMajor),
    reprojectionErrorPx,
    reprojectionErrorRatio,
  }
}

/**
 * Temporal smoother with a tracking-loss grace period. The renderer asks for
 * the current pose every frame; once no detection has been seen for longer
 * than the grace period the pose expires and the cube is hidden.
 */
// Rejection thresholds are relative to marker size: with an estimated focal
// length, legitimately tilted poses already reprojject at ~10-15% of the
// marker edge, so absolute-pixel thresholds would reject good detections.
const MAX_REPROJECTION_RATIO = 0.35
const SHAKING_MAX_REPROJECTION_RATIO = 0.25
const OUTLIER_JUMP_DISTANCE = 0.6
const OUTLIER_REJECT_RATIO = 0.15

export class MarkerPoseSmoother {
  private readonly alpha: number
  private readonly graceMs: number
  private lastAlpha: number
  private lastConfidence = 0
  private lastFoundAt = 0
  private lastNormalCamera: MarkerVec3 | null = null
  private lastOrderedCorners: OrderedMarkerCorners | null = null
  private lastReprojectionErrorPx: number | null = null
  private position: MarkerVec3 | null = null
  private quaternion: MarkerQuat | null = null

  constructor(options?: { alpha?: number; graceMs?: number }) {
    this.alpha = options?.alpha ?? 0.45
    this.graceMs = options?.graceMs ?? DEFAULT_GRACE_MS
    this.lastAlpha = this.alpha
  }

  update(
    corners: readonly MarkerPoint[],
    viewWidth: number,
    viewHeight: number,
    now: number = Date.now(),
    evidence?: PoseUpdateEvidence,
  ) {
    const seedOrdered = orderMarkerCorners(corners)
    if (!seedOrdered) {
      return false
    }

    const currentPosition = this.position
    const currentQuaternion = this.quaternion
    const isReacquiring = !currentPosition || !currentQuaternion || now - this.lastFoundAt > this.graceMs * 4

    // Keep physical corner labels continuous while tracking (see
    // alignCornersToPrevious); on reacquire, seed fresh from image axes.
    const ordered =
      !isReacquiring && this.lastOrderedCorners
        ? alignCornersToPrevious(seedOrdered, this.lastOrderedCorners)
        : seedOrdered
    const pose = estimateCubePoseFromOrdered(ordered, viewWidth, viewHeight)
    if (!pose) {
      return false
    }
    const reprojectionErrorPx = pose.reprojectionErrorPx ?? 0
    const reprojectionRatio = pose.reprojectionErrorRatio ?? 0

    if (!isReacquiring && currentPosition) {
      // Reject implausible detections instead of smoothing toward them.
      // Stricter while shaking: fast motion must not legitimise bad geometry.
      if (reprojectionRatio > MAX_REPROJECTION_RATIO) {
        return false
      }
      if (evidence?.motionState === 'shaking' && reprojectionRatio > SHAKING_MAX_REPROJECTION_RATIO) {
        return false
      }
      const jump = Math.hypot(
        pose.position[0] - currentPosition[0],
        pose.position[1] - currentPosition[1],
        pose.position[2] - currentPosition[2],
      )
      if (jump > OUTLIER_JUMP_DISTANCE && reprojectionRatio > OUTLIER_REJECT_RATIO) {
        return false
      }
    }

    const alpha = Math.min(0.9, Math.max(0.03, evidence?.alpha ?? this.alpha))
    if (isReacquiring || !currentPosition || !currentQuaternion) {
      this.position = pose.position
      this.quaternion = pose.quaternion
    } else {
      this.position = [
        currentPosition[0] + alpha * (pose.position[0] - currentPosition[0]),
        currentPosition[1] + alpha * (pose.position[1] - currentPosition[1]),
        currentPosition[2] + alpha * (pose.position[2] - currentPosition[2]),
      ]
      this.quaternion = slerp(currentQuaternion, pose.quaternion, alpha)
    }

    this.lastAlpha = alpha
    this.lastConfidence = Math.min(1, Math.max(0, 1 - reprojectionRatio / MAX_REPROJECTION_RATIO))
    this.lastNormalCamera = pose.normalCamera ?? null
    this.lastOrderedCorners = ordered
    this.lastReprojectionErrorPx = reprojectionErrorPx
    this.lastFoundAt = now
    return true
  }

  getDiagnostics(now: number = Date.now()): SmootherDiagnostics {
    return {
      alpha: this.lastAlpha,
      confidence: this.lastConfidence,
      normalCamera: this.lastNormalCamera ? [...this.lastNormalCamera] : null,
      reprojectionErrorPx: this.lastReprojectionErrorPx,
      trackingAgeMs: this.lastFoundAt > 0 ? now - this.lastFoundAt : null,
    }
  }

  getPose(now: number = Date.now()): MarkerPose | null {
    if (!this.position || !this.quaternion || now - this.lastFoundAt > this.graceMs) {
      return null
    }

    return { position: [...this.position], quaternion: [...this.quaternion] }
  }

  isTracking(now: number = Date.now()) {
    return this.getPose(now) !== null
  }

  reset() {
    this.position = null
    this.quaternion = null
    this.lastAlpha = this.alpha
    this.lastConfidence = 0
    this.lastFoundAt = 0
    this.lastNormalCamera = null
    this.lastOrderedCorners = null
    this.lastReprojectionErrorPx = null
  }
}
