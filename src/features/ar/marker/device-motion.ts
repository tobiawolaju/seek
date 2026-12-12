import { Accelerometer, Gyroscope, Magnetometer } from 'expo-sensors'

export type MotionState = 'moving' | 'shaking' | 'stationary'

export interface DeviceMotionSnapshot {
  /** Device-frame acceleration including gravity, m/s². */
  acceleration: [number, number, number]
  available: boolean
  /** Low-pass estimated gravity vector in device frame, m/s². */
  gravity: [number, number, number]
  gyroscopeAvailable: boolean
  /** Acceleration with estimated gravity removed, m/s². */
  linearAcceleration: [number, number, number]
  magnetometerAvailable: boolean
  /** Mean |linear acceleration| over the rolling window, m/s². */
  magnitude: number
  sampleCount: number
  state: MotionState
  timestamp: number
  /** Variance of |linear acceleration| over the rolling window. */
  variance: number
}

const UPDATE_INTERVAL_MS = 20 // ~50 Hz
const WINDOW_MS = 300
const GRAVITY_BLEND = 0.2 // per-sample low-pass blend at ~50 Hz

const STATIONARY_MAX_MEAN = 0.18
const STATIONARY_MAX_VARIANCE = 0.08
const SHAKING_MIN_VARIANCE = 1.0
const SHAKING_MIN_MEAN = 4
const FAST_MEAN_THRESHOLD = 2.2

/** Pose-smoothing alpha per motion state (Phase 2 adaptive smoothing). */
export const MOTION_ALPHA = {
  fast: 0.65,
  moving: 0.32,
  shaking: 0.15,
  stationary: 0.12,
} as const

/**
 * Accelerometer-only motion tracker. No gyroscope is required: gravity is
 * estimated with a low-pass filter over accelerometer samples (the portable
 * equivalent of TYPE_GRAVITY), and linear acceleration is the residual.
 *
 * Platform notes:
 * - Android device frame: x right, y up (towards the top of the device),
 *   z out of the screen towards the viewer.
 * - Gyroscope/magnetometer are only probed for availability (diagnostics);
 *   core tracking never depends on them.
 */
export class DeviceMotionTracker {
  private acceleration: [number, number, number] = [0, 0, 0]
  private available = false
  private candidate: MotionState | null = null
  private candidateSince = 0
  private gravity: [number, number, number] = [0, 0, 0]
  private gravitySeeded = false
  private gyroscopeAvailable = false
  private lastTimestamp = 0
  private linearAcceleration: [number, number, number] = [0, 0, 0]
  private magnetometerAvailable = false
  private meanMagnitude = 0
  private samples: { magnitude: number; timestamp: number }[] = []
  private started = false
  private state: MotionState = 'stationary'
  private subscription: { remove: () => void } | null = null
  private variance = 0

  isAvailable() {
    return this.available
  }

  async start() {
    if (this.started) {
      return
    }
    this.started = true

    try {
      this.available = await Accelerometer.isAvailableAsync()
    } catch {
      this.available = false
    }
    try {
      this.gyroscopeAvailable = await Gyroscope.isAvailableAsync()
    } catch {
      this.gyroscopeAvailable = false
    }
    try {
      this.magnetometerAvailable = await Magnetometer.isAvailableAsync()
    } catch {
      this.magnetometerAvailable = false
    }

    if (!this.started || !this.available) {
      return
    }

    try {
      Accelerometer.setUpdateInterval(UPDATE_INTERVAL_MS)
    } catch {
      // Interval is best-effort; default delivery still works.
    }
    this.subscription = Accelerometer.addListener((measurement) => {
      this.handleSample(measurement.x, measurement.y, measurement.z)
    })
  }

  stop() {
    this.started = false
    this.subscription?.remove()
    this.subscription = null
    this.samples = []
    this.gravitySeeded = false
    this.candidate = null
  }

  getSnapshot(): DeviceMotionSnapshot {
    return {
      acceleration: [...this.acceleration],
      available: this.available,
      gravity: [...this.gravity],
      gyroscopeAvailable: this.gyroscopeAvailable,
      linearAcceleration: [...this.linearAcceleration],
      magnetometerAvailable: this.magnetometerAvailable,
      magnitude: this.meanMagnitude,
      sampleCount: this.samples.length,
      state: this.state,
      timestamp: this.lastTimestamp,
      variance: this.variance,
    }
  }

  /** Suggested pose-smoothing alpha for the current motion state. */
  getPoseAlpha(): number {
    if (this.state === 'stationary') {
      return MOTION_ALPHA.stationary
    }
    if (this.state === 'shaking') {
      // Shaking lowers trust in detections; the smoother also rejects
      // high-error poses outright in this state (see MarkerPoseSmoother).
      return MOTION_ALPHA.shaking
    }
    return this.meanMagnitude > FAST_MEAN_THRESHOLD ? MOTION_ALPHA.fast : MOTION_ALPHA.moving
  }

  private classify(mean: number, variance: number, now: number) {
    let candidate: MotionState
    if (variance > SHAKING_MIN_VARIANCE || mean > SHAKING_MIN_MEAN) {
      candidate = 'shaking'
    } else if (mean < STATIONARY_MAX_MEAN && variance < STATIONARY_MAX_VARIANCE) {
      candidate = 'stationary'
    } else {
      candidate = 'moving'
    }

    if (candidate === this.state) {
      this.candidate = null
      return
    }
    if (this.candidate !== candidate) {
      this.candidate = candidate
      this.candidateSince = now
      return
    }
    // Hysteresis: enter shaking quickly, leave/enter other states after a
    // short stable period so the classification does not flicker.
    const holdMs = candidate === 'shaking' ? 80 : 200
    if (now - this.candidateSince >= holdMs) {
      this.state = candidate
      this.candidate = null
    }
  }

  private handleSample(x: number, y: number, z: number) {
    const now = Date.now()
    this.lastTimestamp = now
    this.acceleration = [x, y, z]

    if (!this.gravitySeeded) {
      this.gravity = [x, y, z]
      this.gravitySeeded = true
    } else {
      const blend = GRAVITY_BLEND
      this.gravity = [
        this.gravity[0] + blend * (x - this.gravity[0]),
        this.gravity[1] + blend * (y - this.gravity[1]),
        this.gravity[2] + blend * (z - this.gravity[2]),
      ]
    }

    const linear: [number, number, number] = [x - this.gravity[0], y - this.gravity[1], z - this.gravity[2]]
    this.linearAcceleration = linear
    const magnitude = Math.hypot(linear[0], linear[1], linear[2])

    this.samples.push({ magnitude, timestamp: now })
    while (this.samples.length > 0 && now - this.samples[0].timestamp > WINDOW_MS) {
      this.samples.shift()
    }

    if (this.samples.length >= 5) {
      let sum = 0
      for (const sample of this.samples) {
        sum += sample.magnitude
      }
      const mean = sum / this.samples.length
      let squaredDeviation = 0
      for (const sample of this.samples) {
        squaredDeviation += (sample.magnitude - mean) ** 2
      }
      this.meanMagnitude = mean
      this.variance = squaredDeviation / this.samples.length
      this.classify(mean, this.variance, now)
    } else {
      this.meanMagnitude = magnitude
      this.variance = 0
    }
  }
}

export const deviceMotion = new DeviceMotionTracker()
