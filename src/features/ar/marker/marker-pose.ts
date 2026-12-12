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
  /** Capture timestamp of the source frame (epoch ms, when trustworthy). */
  frameTimestampMs?: number
  motionState?: 'moving' | 'shaking' | 'stationary'
}

export interface SmootherDiagnostics {
  alpha: number
  alphaPosition: number
  confidence: number
  filteredPosition: MarkerVec3 | null
  frameProcessingMs: number | null
  normalCamera: MarkerVec3 | null
  predictedPosition: MarkerVec3 | null
  rawPosition: MarkerVec3 | null
  reprojectionErrorPx: number | null
  trackingAgeMs: number | null
  velocity: MarkerVec3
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

function quaternionMultiply(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ]
}

function quaternionFromRotationVector(vector: Vec3): Quat {
  const angle = Math.hypot(vector[0], vector[1], vector[2])
  if (angle < 1e-12) {
    return [0, 0, 0, 1]
  }
  const scale = Math.sin(angle / 2) / angle
  return [vector[0] * scale, vector[1] * scale, vector[2] * scale, Math.cos(angle / 2)]
}

function rotationVectorFromQuaternion(quaternion: Quat): Vec3 {
  let [x, y, z, w] = quaternion
  if (w < 0) {
    x = -x
    y = -y
    z = -z
    w = -w
  }
  const xyzLength = Math.hypot(x, y, z)
  if (xyzLength < 1e-12) {
    return [0, 0, 0]
  }
  const angle = 2 * Math.atan2(xyzLength, w)
  const scale = angle / xyzLength
  return [x * scale, y * scale, z * scale]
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

type RotationRows = [Vec3, Vec3, Vec3]

function rotationRowsFromAxisAngle(axisAngle: Vec3): RotationRows {
  const [x, y, z] = axisAngle
  const angle = Math.hypot(x, y, z)
  if (angle < 1e-12) {
    return [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
  }
  const ux = x / angle
  const uy = y / angle
  const uz = z / angle
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const t = 1 - c
  return [
    [t * ux * ux + c, t * ux * uy - s * uz, t * ux * uz + s * uy],
    [t * ux * uy + s * uz, t * uy * uy + c, t * uy * uz - s * ux],
    [t * ux * uz - s * uy, t * uy * uz + s * ux, t * uz * uz + c],
  ]
}

function multiplyRotationRows(a: RotationRows, b: RotationRows): RotationRows {
  return [
    [
      a[0][0] * b[0][0] + a[0][1] * b[1][0] + a[0][2] * b[2][0],
      a[0][0] * b[0][1] + a[0][1] * b[1][1] + a[0][2] * b[2][1],
      a[0][0] * b[0][2] + a[0][1] * b[1][2] + a[0][2] * b[2][2],
    ],
    [
      a[1][0] * b[0][0] + a[1][1] * b[1][0] + a[1][2] * b[2][0],
      a[1][0] * b[0][1] + a[1][1] * b[1][1] + a[1][2] * b[2][1],
      a[1][0] * b[0][2] + a[1][1] * b[1][2] + a[1][2] * b[2][2],
    ],
    [
      a[2][0] * b[0][0] + a[2][1] * b[1][0] + a[2][2] * b[2][0],
      a[2][0] * b[0][1] + a[2][1] * b[1][1] + a[2][2] * b[2][1],
      a[2][0] * b[0][2] + a[2][1] * b[1][2] + a[2][2] * b[2][2],
    ],
  ]
}

function projectPlanePoint(
  rotation: RotationRows,
  translation: Vec3,
  planeX: number,
  planeY: number,
  focal: number,
  cx: number,
  cy: number,
): MarkerPoint {
  const camX = rotation[0][0] * planeX + rotation[0][1] * planeY + translation[0]
  const camY = rotation[1][0] * planeX + rotation[1][1] * planeY + translation[1]
  const camZ = rotation[2][0] * planeX + rotation[2][1] * planeY + translation[2]
  return { x: (focal * camX) / camZ + cx, y: (focal * camY) / camZ + cy }
}

/**
 * PnP-style Gauss-Newton refinement of the homography decomposition:
 * minimally adjusts (R, t) to minimise corner reprojection error under the
 * assumed intrinsics. Only RMS-improving steps are accepted, so it can never
 * make the decomposition worse; with an exact focal estimate it converges
 * to the true pose, with an approximate one it distributes the algebraic
 * homography error optimally instead of skewing the axes.
 */
function refinePoseWithReprojection(
  axisX: Vec3,
  axisY: Vec3,
  axisZ: Vec3,
  translation: Vec3,
  planeCorners: MarkerPoint[],
  imageCorners: MarkerPoint[],
  focal: number,
  cx: number,
  cy: number,
): { axisX: Vec3; axisY: Vec3; axisZ: Vec3; translation: Vec3 } {
  let rotation: RotationRows = [
    [axisX[0], axisY[0], axisZ[0]],
    [axisX[1], axisY[1], axisZ[1]],
    [axisX[2], axisY[2], axisZ[2]],
  ]
  let currentTranslation: Vec3 = [...translation]

  const residualsFor = (rot: RotationRows, trans: Vec3): number[] | null => {
    const residuals: number[] = []
    for (let index = 0; index < planeCorners.length; index++) {
      const projected = projectPlanePoint(rot, trans, planeCorners[index].x, planeCorners[index].y, focal, cx, cy)
      if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) {
        return null
      }
      residuals.push(projected.x - imageCorners[index].x, projected.y - imageCorners[index].y)
    }
    return residuals
  }
  const rmsOf = (residuals: number[]) =>
    Math.sqrt(residuals.reduce((sum, value) => sum + value * value, 0) / residuals.length)

  let bestResiduals = residualsFor(rotation, currentTranslation)
  if (!bestResiduals) {
    return { axisX, axisY, axisZ, translation }
  }
  let bestRms = rmsOf(bestResiduals)

  for (let iteration = 0; iteration < 4; iteration++) {
    const parameters = [0, 0, 0, 0, 0, 0]
    const residuals = bestResiduals
    // Numeric Jacobian (8 residuals x 6 parameters).
    const jacobian: number[][] = residuals.map(() => [0, 0, 0, 0, 0, 0])
    let failed = false
    for (let param = 0; param < 6; param++) {
      const eps = param < 3 ? 1e-4 : 1e-4
      const delta = [...parameters]
      delta[param] += eps
      const perturbedRotation =
        param < 3 ? multiplyRotationRows(rotationRowsFromAxisAngle([delta[0], delta[1], delta[2]]), rotation) : rotation
      const perturbedTranslation: Vec3 =
        param < 3
          ? currentTranslation
          : [currentTranslation[0] + delta[3], currentTranslation[1] + delta[4], currentTranslation[2] + delta[5]]
      const perturbed = residualsFor(perturbedRotation, perturbedTranslation)
      if (!perturbed) {
        failed = true
        break
      }
      for (let row = 0; row < residuals.length; row++) {
        jacobian[row][param] = (perturbed[row] - residuals[row]) / eps
      }
    }
    if (failed) {
      break
    }

    // Normal equations (J^T J + lambda I) delta = -J^T r.
    const normalMatrix: number[][] = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0])
    const normalVector: number[] = [0, 0, 0, 0, 0, 0]
    for (let row = 0; row < residuals.length; row++) {
      for (let i = 0; i < 6; i++) {
        normalVector[i] -= jacobian[row][i] * residuals[row]
        for (let j = 0; j < 6; j++) {
          normalMatrix[i][j] += jacobian[row][i] * jacobian[row][j]
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      normalMatrix[i][i] += 1e-9
    }
    const solution = solveLinearSystem(normalMatrix, normalVector)
    if (!solution || solution.some((value) => !Number.isFinite(value))) {
      break
    }

    // Clamp the step so a single iteration cannot jump wildly.
    const rotationStep = Math.hypot(solution[0], solution[1], solution[2])
    const translationStep = Math.hypot(solution[3], solution[4], solution[5])
    const stepScale = Math.min(1, 0.1 / (rotationStep || 1e-12), 0.2 / (translationStep || 1e-12))
    const scaled = solution.map((value) => value * stepScale)

    const candidateRotation = multiplyRotationRows(
      rotationRowsFromAxisAngle([scaled[0], scaled[1], scaled[2]]),
      rotation,
    )
    const candidateTranslation: Vec3 = [
      currentTranslation[0] + scaled[3],
      currentTranslation[1] + scaled[4],
      currentTranslation[2] + scaled[5],
    ]
    const candidateResiduals = residualsFor(candidateRotation, candidateTranslation)
    if (!candidateResiduals) {
      break
    }
    const candidateRms = rmsOf(candidateResiduals)
    if (candidateRms >= bestRms) {
      break
    }
    rotation = candidateRotation
    currentTranslation = candidateTranslation
    bestResiduals = candidateResiduals
    bestRms = candidateRms
  }

  return {
    axisX: [rotation[0][0], rotation[1][0], rotation[2][0]],
    axisY: [rotation[0][1], rotation[1][1], rotation[2][1]],
    axisZ: [rotation[0][2], rotation[1][2], rotation[2][2]],
    translation: currentTranslation,
  }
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

  let axisX = normalize([column1[0] * scale, column1[1] * scale, column1[2] * scale])
  const axisYRaw: Vec3 = [column2[0] * scale, column2[1] * scale, column2[2] * scale]
  if (!axisX) {
    return null
  }
  const projection = dot(axisYRaw, axisX)
  let axisY = normalize([
    axisYRaw[0] - projection * axisX[0],
    axisYRaw[1] - projection * axisX[1],
    axisYRaw[2] - projection * axisX[2],
  ])
  if (!axisY) {
    return null
  }
  let axisZ = cross(axisX, axisY)

  // PnP-style refinement: adjust (R, t) to minimise reprojection error.
  const refined = refinePoseWithReprojection(
    axisX,
    axisY,
    axisZ,
    translation,
    planeCorners,
    imageCorners,
    focal,
    cx,
    cy,
  )
  axisX = refined.axisX
  axisY = refined.axisY
  axisZ = refined.axisZ
  translation = refined.translation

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

const PREDICTION_HORIZON_MS = 120
const MAX_PREDICTION_DISPLACEMENT = 0.35
const MAX_PREDICTION_ANGLE_RAD = 0.35
const VELOCITY_SMOOTHING = 0.35

export class MarkerPoseSmoother {
  private readonly alpha: number
  private readonly graceMs: number
  private angularVelocity: Vec3 = [0, 0, 0]
  private lastAlpha: number
  private lastAlphaPosition: number
  private lastConfidence = 0
  private lastFoundAt = 0
  private lastFrameTimestampMs: number | null = null
  private lastNormalCamera: MarkerVec3 | null = null
  private lastOrderedCorners: OrderedMarkerCorners | null = null
  private lastProcessingMs: number | null = null
  private lastRawAt = 0
  private lastRawPosition: MarkerVec3 | null = null
  private lastRawQuaternion: MarkerQuat | null = null
  private lastRawVelocity: Vec3 = [0, 0, 0]
  private lastReprojectionErrorPx: number | null = null
  private position: MarkerVec3 | null = null
  private quaternion: MarkerQuat | null = null
  private rawPosition: MarkerVec3 | null = null
  private velocity: Vec3 = [0, 0, 0]

  constructor(options?: { alpha?: number; graceMs?: number }) {
    this.alpha = options?.alpha ?? 0.45
    this.graceMs = options?.graceMs ?? DEFAULT_GRACE_MS
    this.lastAlpha = this.alpha
    this.lastAlphaPosition = this.alpha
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

    // Drop stale/out-of-order measurements when frame timestamps are sane.
    const frameTimestampMs = evidence?.frameTimestampMs
    if (frameTimestampMs != null && this.lastFrameTimestampMs != null && frameTimestampMs < this.lastFrameTimestampMs) {
      return false
    }

    const quaternionAlpha = Math.min(0.9, Math.max(0.03, evidence?.alpha ?? this.alpha))
    let positionAlpha = quaternionAlpha
    if (isReacquiring || !currentPosition || !currentQuaternion) {
      this.position = pose.position
      this.quaternion = pose.quaternion
      this.velocity = [0, 0, 0]
      this.angularVelocity = [0, 0, 0]
      this.lastRawVelocity = [0, 0, 0]
      positionAlpha = 1
    } else {
      // Velocity-adaptive position filtering (separate from quaternion):
      // slow/still tracking stays heavily smoothed, translation speed and
      // direction reversals open the filter up so the cube does not trail.
      const dtSeconds = this.lastRawAt > 0 ? Math.min(0.25, Math.max(0.005, (now - this.lastRawAt) / 1000)) : 0.033
      const rawVelocity: Vec3 = this.lastRawPosition
        ? [
            (pose.position[0] - this.lastRawPosition[0]) / dtSeconds,
            (pose.position[1] - this.lastRawPosition[1]) / dtSeconds,
            (pose.position[2] - this.lastRawPosition[2]) / dtSeconds,
          ]
        : [0, 0, 0]
      const velocityBlend = VELOCITY_SMOOTHING
      this.velocity = [
        this.velocity[0] + velocityBlend * (rawVelocity[0] - this.velocity[0]),
        this.velocity[1] + velocityBlend * (rawVelocity[1] - this.velocity[1]),
        this.velocity[2] + velocityBlend * (rawVelocity[2] - this.velocity[2]),
      ]
      const speed = Math.hypot(this.velocity[0], this.velocity[1], this.velocity[2])
      const speedAlpha = Math.min(0.85, Math.max(0.08, 0.08 + 0.2 * speed))
      const evidenceAlpha = evidence?.alpha ?? this.alpha
      positionAlpha = Math.min(0.9, Math.max(0.05, Math.max(speedAlpha, evidenceAlpha * 0.6)))
      const reversing =
        rawVelocity[0] * this.lastRawVelocity[0] +
          rawVelocity[1] * this.lastRawVelocity[1] +
          rawVelocity[2] * this.lastRawVelocity[2] <
        0
      if (reversing) {
        positionAlpha = Math.min(0.9, positionAlpha * 1.5)
      }
      this.lastRawVelocity = rawVelocity

      if (this.lastRawQuaternion) {
        const inverse: MarkerQuat = [
          -this.lastRawQuaternion[0],
          -this.lastRawQuaternion[1],
          -this.lastRawQuaternion[2],
          this.lastRawQuaternion[3],
        ]
        const delta = quaternionMultiply(pose.quaternion, inverse)
        const rotationVector = rotationVectorFromQuaternion(delta)
        const omega: Vec3 = [
          rotationVector[0] / dtSeconds,
          rotationVector[1] / dtSeconds,
          rotationVector[2] / dtSeconds,
        ]
        const omegaLength = Math.hypot(omega[0], omega[1], omega[2])
        const omegaScale = omegaLength > 6 ? 6 / omegaLength : 1
        this.angularVelocity = [
          this.angularVelocity[0] + velocityBlend * (omega[0] * omegaScale - this.angularVelocity[0]),
          this.angularVelocity[1] + velocityBlend * (omega[1] * omegaScale - this.angularVelocity[1]),
          this.angularVelocity[2] + velocityBlend * (omega[2] * omegaScale - this.angularVelocity[2]),
        ]
      }

      this.position = [
        currentPosition[0] + positionAlpha * (pose.position[0] - currentPosition[0]),
        currentPosition[1] + positionAlpha * (pose.position[1] - currentPosition[1]),
        currentPosition[2] + positionAlpha * (pose.position[2] - currentPosition[2]),
      ]
      this.quaternion = slerp(currentQuaternion, pose.quaternion, quaternionAlpha)
    }

    this.rawPosition = pose.position
    this.lastRawPosition = pose.position
    this.lastRawQuaternion = pose.quaternion
    this.lastRawAt = now
    if (frameTimestampMs != null) {
      this.lastFrameTimestampMs = frameTimestampMs
      const processingMs = now - frameTimestampMs
      this.lastProcessingMs = processingMs >= 0 && processingMs <= 2000 ? processingMs : null
    }
    this.lastAlpha = quaternionAlpha
    this.lastAlphaPosition = positionAlpha
    this.lastConfidence = Math.min(1, Math.max(0, 1 - reprojectionRatio / MAX_REPROJECTION_RATIO))
    this.lastNormalCamera = pose.normalCamera ?? null
    this.lastOrderedCorners = ordered
    this.lastReprojectionErrorPx = reprojectionErrorPx
    this.lastFoundAt = now
    return true
  }

  getDiagnostics(now: number = Date.now()): SmootherDiagnostics {
    const predicted = this.predictedPose(now)
    return {
      alpha: this.lastAlpha,
      alphaPosition: this.lastAlphaPosition,
      confidence: this.lastConfidence,
      filteredPosition: this.position ? [...this.position] : null,
      frameProcessingMs: this.lastProcessingMs,
      normalCamera: this.lastNormalCamera ? [...this.lastNormalCamera] : null,
      predictedPosition: predicted ? [...predicted.position] : null,
      rawPosition: this.rawPosition ? [...this.rawPosition] : null,
      reprojectionErrorPx: this.lastReprojectionErrorPx,
      trackingAgeMs: this.lastFoundAt > 0 ? now - this.lastFoundAt : null,
      velocity: [...this.velocity],
    }
  }

  getPose(now: number = Date.now()): MarkerPose | null {
    return this.predictedPose(now)
  }

  /**
   * Filtered pose extrapolated by the tracked velocity over the pose age
   * (capped at PREDICTION_HORIZON_MS). This compensates filter + detection
   * latency during translation without letting prediction run away: the
   * displacement and rotation caps bound how far it can lead the filter.
   */
  private predictedPose(now: number): MarkerPose | null {
    if (!this.position || !this.quaternion || now - this.lastFoundAt > this.graceMs) {
      return null
    }

    // Predict from capture time when a trustworthy frame timestamp is
    // available, so scan/queue latency is compensated too; otherwise fall
    // back to time since the last pose was received.
    const frameAgeMs =
      this.lastFrameTimestampMs != null && now >= this.lastFrameTimestampMs ? now - this.lastFrameTimestampMs : null
    const ageForPredictionMs = frameAgeMs ?? now - this.lastFoundAt
    const horizonSeconds = Math.min(Math.max(0, ageForPredictionMs), PREDICTION_HORIZON_MS) / 1000
    let position: MarkerVec3 = [...this.position]
    let quaternion: MarkerQuat = [...this.quaternion]

    if (horizonSeconds > 0) {
      const displacement: Vec3 = [
        this.velocity[0] * horizonSeconds,
        this.velocity[1] * horizonSeconds,
        this.velocity[2] * horizonSeconds,
      ]
      const displacementLength = Math.hypot(displacement[0], displacement[1], displacement[2])
      const displacementScale =
        displacementLength > MAX_PREDICTION_DISPLACEMENT ? MAX_PREDICTION_DISPLACEMENT / displacementLength : 1
      position = [
        this.position[0] + displacement[0] * displacementScale,
        this.position[1] + displacement[1] * displacementScale,
        this.position[2] + displacement[2] * displacementScale,
      ]

      const angle =
        Math.hypot(this.angularVelocity[0], this.angularVelocity[1], this.angularVelocity[2]) * horizonSeconds
      if (angle > 1e-9) {
        const clampedAngle = Math.min(angle, MAX_PREDICTION_ANGLE_RAD)
        const scale = clampedAngle / angle
        const delta = quaternionFromRotationVector([
          this.angularVelocity[0] * horizonSeconds * scale,
          this.angularVelocity[1] * horizonSeconds * scale,
          this.angularVelocity[2] * horizonSeconds * scale,
        ])
        quaternion = quaternionMultiply(delta, this.quaternion)
      }
    }

    return {
      normalCamera: this.lastNormalCamera ? [...this.lastNormalCamera] : undefined,
      position,
      quaternion,
    }
  }

  isTracking(now: number = Date.now()) {
    return this.getPose(now) !== null
  }

  reset() {
    this.position = null
    this.quaternion = null
    this.angularVelocity = [0, 0, 0]
    this.velocity = [0, 0, 0]
    this.lastAlpha = this.alpha
    this.lastAlphaPosition = this.alpha
    this.lastConfidence = 0
    this.lastFoundAt = 0
    this.lastFrameTimestampMs = null
    this.lastNormalCamera = null
    this.lastOrderedCorners = null
    this.lastProcessingMs = null
    this.lastRawAt = 0
    this.lastRawPosition = null
    this.lastRawQuaternion = null
    this.lastRawVelocity = [0, 0, 0]
    this.lastReprojectionErrorPx = null
    this.rawPosition = null
  }
}
